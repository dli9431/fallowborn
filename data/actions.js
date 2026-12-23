/* Fallowborn — daily focus and one-time deed metadata.
   Executable handlers and invariant guards remain private to js/actions.js. */
window.FBDATA = window.FBDATA || {};

/* Section order and layout belong to data. Renderer types are a bounded UI
   contract; new systems can add ordinary deed sections without panel code. */
FBDATA.deedSections = [
  { id:'tutorial', type:'tutorial', order:0, layout:'both' },
  { id:'commitments', type:'commitments', order:20, layout:'both' },
  { id:'campaigns', type:'campaigns', order:30, layout:'both' },
  { id:'holy_campaign', type:'holy_campaign', order:40, layout:'both', system:'great_holy_wars' },
  { id:'household_summary', type:'household_summary', order:50, layout:'both' },
  { id:'next_steps', type:'next_steps', order:60, layout:'both' },
  { id:'focus', type:'focus', order:70, layout:'both', open:true,
    label:'Daily Focus - repeats automatically whenever a day passes' },
  { id:'work', type:'deeds', order:80, layout:'theme', open:true,
    label:'🧰 Work & Wealth', subhead:'One-time deeds' },
  { id:'life', type:'deeds', order:90, layout:'theme',
    label:'🌿 Life & Family', subhead:'One-time deeds' },
  { id:'faith', type:'deeds', order:100, layout:'theme',
    label:'🕯 Faith & Community', subhead:'One-time deeds' },
  { id:'cities', type:'deeds', order:102, layout:'both', system:'civic_institutions',
    label:'🏛 City dealings', subhead:'Councils and senates' },
  { id:'church_dealings', type:'deeds', order:104, layout:'both', system:'episcopal_sees',
    label:'✝ Church dealings', subhead:'Bishoprics and patriarchates' },
  { id:'offices', type:'deeds', order:106, layout:'both', system:'roman_offices',
    label:'🏛 Offices & Legitimacy', subhead:'Appointments and imperial claims' },
  { id:'local_kingship', type:'deeds', order:108, layout:'both',
    label:'👑 Local kingship', subhead:'Kin, recognition and obligations' },
  { id:'elective_crown', type:'deeds', order:108, layout:'both',
    label:'👑 Elective crown', subhead:'Candidates, political assent and public obligations' },
  { id:'administration', type:'deeds', order:108, layout:'both', system:'public_offices',
    label:'🏛 Public administration', subhead:'Appointments, receipts and accession' },
  { id:'realm', type:'deeds', order:110, layout:'theme',
    label:'👑 Rank & Realm', subhead:'One-time deeds' },
  { id:'war', type:'deeds', order:120, layout:'theme',
    label:'⚔ War & Diplomacy', subhead:'One-time deeds' },
  { id:'deeds', type:'deeds', order:80, layout:'action-type', open:true,
    label:'⚡ One-shot & recurring deeds', subhead:'One-shot & recurring deeds' },
  { id:'personal', type:'deeds', order:90, layout:'action-type',
    label:'🌿 Personal decisions', subhead:'Personal decisions' },
  { id:'ruler', type:'deeds', order:100, layout:'action-type',
    deedConditions:{ anyOf:[{ station:'isLanded' }, { holdsBishopric:true }, { abbeyHead:true }, { papalOffice:true }] },
    deedRealmRuler:true, fallbackSection:'personal',
    label:'👑 Ruler decisions', subhead:'Ruler decisions' }
];
FBDATA.deedSectionDefaults = { theme:'realm', choices:'personal', immediate:'deeds' };

/* Attached stories appear as entries inside the Deeds sections that own their
   kind of decision. A record names a theme section, ordered fallbacks for
   when that section is unavailable, an optional action-type section and an
   icon. followStoryline places a companion, such as opening goals, beside the
   storyline it accompanies. A world story that currently offers no choice
   gathers behind the affairs entry instead of occupying a section. stories
   overrides the type record for one story id. guide names the Guide entry
   the story sheet's Guide button opens; a record without one uses the
   affairs record's. */
FBDATA.storyPlacements = {
  affairs:{ section:'war', fallback:['realm'], actionTypeSection:'personal', icon:'📜', guide:'stories-overview' },
  types:{
    household_track:{ section:'work', actionTypeSection:'personal', icon:'📖', guide:'household-stories' },
    household_observer:{ section:'work', actionTypeSection:'personal', icon:'📖', guide:'household-stories' },
    household_party:{ section:'life', actionTypeSection:'personal', icon:'📖', guide:'household-stories' },
    household_refuge:{ section:'life', actionTypeSection:'personal', icon:'📖', guide:'household-stories' },
    local_threat:{ section:'life', actionTypeSection:'personal', icon:'📖' },
    opening_profile:{ section:'work', actionTypeSection:'personal', icon:'🎯', followStoryline:true, guide:'opening-goals' },
    political_track:{ section:'offices', fallback:['realm'], actionTypeSection:'personal', icon:'📖' },
    civic_candidacy:{ section:'cities', fallback:['realm'], actionTypeSection:'personal', icon:'🏛' },
    expedition_participation:{ section:'war', fallback:['realm'], actionTypeSection:'personal', icon:'⚔' },
    ruler_agenda:{ section:'realm', actionTypeSection:'ruler', icon:'👑', guide:'ruler-agendas' },
    court_settlement:{ section:'offices', fallback:['realm'], actionTypeSection:'ruler', icon:'👑' },
    ruler_restoration:{ section:'offices', fallback:['realm'], actionTypeSection:'ruler', icon:'👑' },
    contested_office:{ section:'offices', fallback:['realm'], actionTypeSection:'ruler', icon:'👑' },
    polity_foundation:{ section:'offices', fallback:['realm'], actionTypeSection:'ruler', icon:'👑' },
    government_contest:{ section:'cities', fallback:['realm'], actionTypeSection:'ruler', icon:'🏛' },
    campaign:{ section:'war', actionTypeSection:'ruler', icon:'⚔' },
    holy_war:{ section:'war', actionTypeSection:'ruler', icon:'⚔' },
    expedition_preparation:{ section:'war', actionTypeSection:'ruler', icon:'⚔' },
    expedition_program:{ section:'war', actionTypeSection:'ruler', icon:'⚔' },
    expedition_undertaking:{ section:'war', actionTypeSection:'ruler', icon:'⚔' },
    partition:{ section:'realm', actionTypeSection:'ruler', icon:'📜' },
    succession_partition:{ section:'realm', actionTypeSection:'ruler', icon:'📜' },
    designated_succession:{ section:'realm', actionTypeSection:'ruler', icon:'📜' },
    diplomatic_exchange:{ section:'realm', actionTypeSection:'ruler', icon:'📜' },
    recognition:{ section:'realm', actionTypeSection:'ruler', icon:'📜' },
    treaty_settlement:{ section:'realm', actionTypeSection:'ruler', icon:'📜' },
    tribute_cession:{ section:'realm', actionTypeSection:'ruler', icon:'📜' },
    civilian_migration:{ section:'realm', actionTypeSection:'ruler', icon:'📜' }
  },
  stories:{}
};

/* County community projects are territorial policy, not personal conversion
   deeds. Land presents these definitions from an explicit county context;
   events and AI decisions use the same ids. */
FBDATA.countyCommunityPolicies = {
  voluntary:{
    id:'voluntary', label:'Voluntary outreach',
    desc:'Patronage and preaching invite change without compulsion.'
  },
  integrative:{
    id:'integrative', label:'Integrative settlement',
    desc:'Local office, marriage, schooling, and patronage draw communities together.'
  },
  coercive:{
    id:'coercive', label:'Coercive enforcement',
    desc:'Officials compel conformity, provoking resistance, unrest, and flight.',
    modifier:'community_coercion'
  }
};

FBDATA.focuses = [
  /* Commoner and career focuses. A focus waits for the age of 16 unless it
     sets childhood, and is offered at home unless contexts also names afield,
     the soldier's day in disguise. visibility decides the rest. */
  { id:'study', label:'📖 Study', order:0,
    desc:'Learn from whoever will teach you.', childhood:true,
    visibility:{ ageMax:15 }, handler:'study' },
  { id:'play', label:'🪁 Play', order:1,
    desc:'Childhood is short. Spend it well.', childhood:true,
    visibility:{ ageMax:15 }, handler:'play' },
  /* Rest and devotion for commoners. Gentry, landed rulers, clergy and church
     office holders, and leaders of a following keep their own versions below. */
  { id:'rest', label:'🛌 Rest and mend', order:2,
    desc:'Recover strength, slowly.', contexts:['home', 'afield'],
    visibility:{ landlessLeader:false,
      rolesNone:['church_office', 'landed_ruler', 'unlanded_gentry', 'secular_clergy', 'cloistered'] },
    handler:'rest' },
  { id:'pray', label:'🙏 Keep the faith', order:3,
    desc:'Daily devotions. (+piety)', contexts:['home', 'afield'],
    visibility:{ landlessLeader:false,
      rolesNone:['church_office', 'landed_ruler', 'unlanded_gentry', 'secular_clergy', 'cloistered'] },
    handler:'pray' },
  { id:'toil', label:'🌾 Work the fields', order:4,
    desc:'Earn harvest income from fieldwork. This focus does not train skills.', vocational:'farmer', shortcutFamily:'farmer-work',
    visibility:{ anyOf:[{ station:'isSerf' }, { householdServiceActive:true }],
      rolesNone:['following_leader', 'landless_rank_holder'] }, duesNote:true, handler:'toil' },
  { id:'militia', label:'🛡 Practice with the levy', order:5,
    desc:'Practice fighting with the local levy. Can improve Martial over time; earns no focus income.',
    visibility:{ notStation:'isGentle', careerRolesNone:['cloister'], sex:'m', qualifiedRolesNone:['arms'],
      rolesNone:['following_leader', 'landless_rank_holder'] },
    duesNote:true, handler:'militia' },
  { id:'work_land', label:'🌾 Work your land', order:6,
    desc:'Your own soil, your own sweat.', vocational:'farmer', shortcutFamily:'farmer-work',
    visibility:{ station:'isFreeholder', careerRoles:['labor'], rolesNone:['following_leader', 'landless_rank_holder'] },
    handler:'work_land' },
  { id:'market', label:'⚖ Haggle at market', order:7,
    desc:'Turn surplus into silver. (stewardship pays)', vocational:'merchant',
    visibility:{ station:'isFreeholder', rolesNone:['following_leader', 'landless_rank_holder'] }, handler:'market' },
  { id:'keep_house', label:'🧶 Manage the household', order:8,
    desc:'Manage stores and household work to earn coin. Higher Stewardship increases income. Can improve Stewardship or Diplomacy over time.',
    visibility:{ sex:'f', notStation:'isLanded' }, duesNote:true, handler:'keep_house' },
  { id:'craft_work', label:'🔨 Work the bench', order:9,
    desc:'Steady hands, steady coin.', vocational:'craftsman',
    visibility:{ careerRoles:['craft'], notStation:'isLanded', rolesNone:['following_leader', 'landless_rank_holder'] },
    handler:'craft_work' },
  { id:'trade_run', label:'🐫 Run trade ventures', order:10,
    desc:'Buy low here, sell high there.', vocational:'merchant',
    visibility:{ careerRoles:['trading'], notStation:'isLanded', rolesNone:['following_leader', 'landless_rank_holder'] },
    handler:'trade_run' },
  /* actionPolicies.keep_records.professions also limits Keep records to those
     careers, worked past apprenticeship. */
  { id:'keep_records', label:'📜 Keep records', order:11,
    desc:'Draft accounts, instruments, and judgments. (Learning and Stewardship pay)', vocational:'administration',
    visibility:{ notStation:'isLanded' }, handler:'keep_records' },
  { id:'practice_physic', label:'🌿 Practice physic', order:12,
    desc:'Diagnose, prescribe, and tend the sick. (Learning pays; qualified care protects the household)', vocational:'physician',
    visibility:{ notStation:'isLanded', qualifiedCareers:['physician'] }, handler:'practice_physic' },
  { id:'scholarly_work', label:'📚 Study and write', order:13,
    desc:'Copy, argue, observe, and write for patrons. (adds national research)', vocational:'scholar',
    visibility:{ notStation:'isLanded', qualifiedCareers:['scholar'] }, handler:'scholarly_work' },
  { id:'drill', label:'⚔ Drill at arms', order:14,
    desc:'The sergeant’s stick teaches quickly.', vocational:'soldier', contexts:['home', 'afield'],
    visibility:{ anyOf:[{ afield:true }, { notStation:'isLanded', qualifiedRoles:['arms'], sex:'m' }],
      rolesNone:['following_leader', 'landless_rank_holder'] }, handler:'drill' },
  { id:'stand_guard', label:'🏰 Stand garrison duty', order:15,
    desc:'Dull, cold, and paid.', vocational:'soldier',
    visibility:{ notStation:'isLanded', qualifiedRoles:['arms'], sex:'m', rolesNone:['following_leader', 'landless_rank_holder'] },
    handler:'stand_guard' },
  { id:'copy_books', label:'✒ Copy manuscripts', order:16,
    desc:'Letters, slowly mastered. (+learning, +piety)', vocational:['monk', 'priest'],
    visibility:{ anyOf:[{ abbeyHead:true }, { notStation:'isLanded', careerRoles:['cloister', 'clergy'] }] }, handler:'copy_books' },
  { id:'serve_church', label:'🕯 Serve the faithful', order:17,
    desc:'Alms, sermons, and burials.', vocational:['monk', 'priest'],
    visibility:{ anyOf:[{ abbeyHead:true }, { notStation:'isLanded', careerRoles:['cloister', 'clergy'] }] }, handler:'serve_church' },
  /* Noble, ruler, church and situational focuses. visibility decides who is
     offered each one; a description in braces reads the values its routine
     names (docs/MODDING.md, Built-in focus visibility and descriptions). */
  { id:'manage_manor', label:'🏡 Manage the manor', order:18,
    desc:'Rents, reeves, and repairs.', vocational:'noble',
    visibility:{ station:'isGentry' }, handler:'manage_manor' },
  { id:'serve_lord', label:'🤝 Attend the lord’s hall', order:19,
    desc:'Be seen, be useful, be remembered.', vocational:'noble',
    visibility:{ anyOf:[{ station:'isGentry' },
      { rolesAny:['landless_rank_holder'], rolesNone:['following_leader'] }] }, handler:'serve_lord' },
  /* The chatelaine's road: noblewomen command through the household and the
     court, not the drill yard. Standing and polish instead of swordplay. */
  { id:'courtly_graces', label:'🕊 Cultivate the court', order:20,
    desc:'+{prestige} prestige and +{standing} Standing with {recipient} per season, with a chance to train Diplomacy.',
    vocational:'noble', visibility:{ ageMin:16, anyOf:[{ sex:'f', station:'isGentle' },
      { rolesAny:['landless_rank_holder'], rolesNone:['following_leader'] }] }, handler:'courtly_graces' },
  { id:'train_arms', label:'⚔ Train at arms', order:21,
    desc:'A blade kept sharp.',
    visibility:{ ageMin:16, sex:'m', anyOf:[{ stationsAll:['isGentle', 'isLanded'] },
      { station:'isGentle', qualifiedRolesNone:['arms'] },
      { rolesAny:['landless_rank_holder'], rolesNone:['following_leader'] }] }, handler:'train_arms' },
  { id:'lead_host', label:'🚩 Lead the host', order:22,
    desc:{ forms:{ select:'value', param:'command', cases:{
      ownWar:'Command your men in the field. (steadies the host for the next field battle)',
      holyWar:'Command your host in the holy war. (+martial over time)',
      rankedContingent:'Lead your ruler’s contingent. A field victory may win the rank of {rank}. (+Martial, +ruler Standing)',
      baronyContingent:'Lead your ruler’s contingent. A field victory may win a barony. (+Martial, +ruler Standing)',
      other:'Serve in your {term:liege}’s host. (+{term:liege} Standing)' } } },
    visibility:{ anyOf:[{ atWar:true }, { holyWarHost:true }, { militaryCommand:true }, { liegeHost:true },
      { rolesAny:['following_leader'] }] },
    handler:'lead_host' },
  { id:'scheming', label:'🕸 Advance the plot', order:23,
    desc:{ forms:{ select:'value', param:'plot', cases:{
      inMotion:'Weaving: {power}/{needed}. Patience, whispers, ink.',
      other:'No plot in motion.' } } },
    visibility:{ ageMin:16, activePlot:true }, handler:'scheming' },
  { id:'shepherd_diocese', label:'🕯 Shepherd the diocese', order:24,
    desc:'Visit, teach, correct, and reconcile. (+piety, +Popular support, +Learning over time)',
    visibility:{ holdsBishopric:true }, handler:'shepherd_diocese' },
  { id:'administer_temporalities', label:'🔑 Administer the temporalities', order:25,
    desc:'Oversee episcopal rents, officers, and obligations. (+income, +liege Standing, +Stewardship over time)',
    visibility:{ holdsBishopric:true }, handler:'administer_temporalities' },
  { id:'govern', label:'🏛 Govern the demesne', order:26,
    desc:'Ledgers, judgments, and roads. (+revenue, +standing)',
    visibility:{ station:'isLanded', churchOfficeOnly:false }, handler:'govern' },
  { id:'patronize', label:'📜 Patronize scholars', order:27,
    desc:{ forms:{ select:'value', param:'patronage', cases:{
      nationalProject:'Fund learned people; their work aids the national project {technology}.',
      other:'Fund learned people; their work is banked until the nation begins a technology.' } } },
    visibility:{ ageMin:16, station:'isLanded' }, handler:'patronize' },
  { id:'lead_followers', label:'🛡 Keep your followers company', order:28,
    desc:'Eat, train and settle quarrels with your sworn followers. Earns no focus income.',
    contexts:['home'], visibility:{ ageMin:16, followers:{ min:1, of:'any' }, rolesNone:['following_leader'] },
    handler:'declarative_focus' },
  /* Devotion and rest by role, in place of Keep the faith and Rest and mend.
     The audiences do not overlap: a leader of a following without land, then
     a church office or a clerical life outside rule, then a landed ruler,
     then gentle rank without land. Everyone else keeps the commoner's. */
  { id:'ruler_devotion', handler:'declarative_focus', label:'👑 Keep the court’s devotions', order:29,
    desc:'Endow prayers at the {term:temple} and keep the great feasts in state. The head of your faith or your local bishop takes note. (+piety, +prestige, +Standing)',
    contexts:['home', 'afield'], art:'prayer',
    visibility:{ rolesAny:['landed_ruler'], rolesNone:['church_office'] } },
  { id:'ruler_hunt', handler:'declarative_focus', label:'🦅 Hunt with the court', order:30,
    desc:'Ride out with hawks and hounds, and the court rides with you. (+health, +prestige, +Martial over time)',
    contexts:['home', 'afield'], art:'woodland',
    visibility:{ rolesAny:['landed_ruler'], rolesNone:['church_office'] } },
  { id:'gentry_devotion', handler:'declarative_focus', label:'🕯 Lead the household’s prayers', order:31,
    desc:'Keep your household at prayer and stand beside your lord at the {term:temple}. (+piety, +Standing with your lord or patron)',
    contexts:['home', 'afield'], art:'prayer',
    visibility:{ landlessLeader:false, rolesAny:['unlanded_gentry'],
      rolesNone:['church_office', 'landed_ruler', 'secular_clergy', 'cloistered'] } },
  { id:'gentry_hunt', handler:'declarative_focus', label:'🦌 Ride to the hunt', order:32,
    desc:'Spend the day in the saddle after deer and boar. (+health, +prestige, +Martial over time)',
    contexts:['home', 'afield'], art:'woodland',
    visibility:{ landlessLeader:false, rolesAny:['unlanded_gentry'],
      rolesNone:['church_office', 'landed_ruler', 'secular_clergy', 'cloistered'] } },
  { id:'clergy_devotion', handler:'declarative_focus', label:'📿 Keep the hours of prayer', order:33,
    desc:'Pray the appointed hours and study the holy texts. (+piety, +Learning over time, +Standing with your local bishop)',
    contexts:['home', 'afield'], art:'prayer',
    visibility:{ landlessLeader:false, anyOf:[{ rolesAny:['church_office'] },
      { rolesAny:['secular_clergy', 'cloistered'], rolesNone:['landed_ruler'] }] } },
  { id:'clergy_retreat', handler:'declarative_focus', label:'🌿 Withdraw in retreat', order:34,
    desc:'Step back from your duties for quiet, prayer and rest. (+health, +piety)',
    contexts:['home', 'afield'], art:'rest',
    visibility:{ landlessLeader:false, anyOf:[{ rolesAny:['church_office'] },
      { rolesAny:['secular_clergy', 'cloistered'], rolesNone:['landed_ruler'] }] } },
  { id:'leader_devotion', handler:'declarative_focus', label:'🔥 Lead the camp’s rites', order:35,
    desc:'Lead prayers to {term:deity} before the gathered camp, so all can see whose favor its leader keeps. (+piety, +prestige)',
    contexts:['home', 'afield'], art:'prayer',
    visibility:{ landlessLeader:true } },
  { id:'camp_rest', handler:'declarative_focus', label:'🏕 Rest in camp', order:36,
    desc:'Let the camp rest, mend its gear and share food with your people. (+health, +member support where your following keeps it)',
    contexts:['home', 'afield'], art:'rest',
    visibility:{ landlessLeader:true } },
  /* Command focuses for leaders of a following. Their work is a command
     routine below; each preview says which of its effects apply. */
  { id:'ride_columns', label:'🐎 Ride among the columns and camps', order:2101,
    desc:'Ride from host to host to see to horses, scouts and discipline. While your following is at war, each day steadies its hosts for their next field battle, as leading the host does. (+Martial over time)',
    contexts:['home'], visibility:{ rolesAny:['following_leader'] }, handler:'declarative_focus',
    variants:[{ id:'command_scene', selector:{ rolesAny:['following_leader'] }, art:'command' }] },
  { id:'hold_council', label:'⛺ Hold council with the commanders', order:2102,
    desc:'Sit with your commanders and the heads of the households. Where they apply, this raises the support of your following’s members, your Standing with the person who issued your commission and the loyalty of your captains. (+Diplomacy over time)',
    contexts:['home'], visibility:{ rolesAny:['following_leader'] }, handler:'declarative_focus',
    variants:[{ id:'council_scene', selector:{ rolesAny:['following_leader'] }, art:'hall' }] },
  { id:'hunt_with_guard', label:'🏹 Hunt and train with the guard', order:2103,
    desc:'Hunt, ride and shoot with the men of your guard. (+Martial over time, a little prestige)',
    contexts:['home'], visibility:{ rolesAny:['following_leader'] }, handler:'declarative_focus',
    variants:[{ id:'hunt_scene', selector:{ rolesAny:['following_leader'] }, art:'training' }] }
];

FBDATA.deeds = [
  { id:'poach', systems:['manorial_tenure'], label:'🗡 Desperate measures…', order:0,
    desc:'Choose an illegal way to take food, goods, or coin from the lord.', section:'work', group:'work', flow:'choices', cooldownDays:30,
    visibility:{ station:'isSerf' }, handler:'poach' },
  { id:'scheme_rival', label:'🗡 Scheme against {rival}', order:1,
    section:'life', group:'life', flow:'immediate', cooldownDays:60, handler:'scheme_rival' },
  { id:'seek_match', label:'💍 Seek a match', order:2,
    section:'life', group:'life', flow:'choices', handler:'seek_match' },
  { id:'propose', label:'💒 Propose marriage', order:3,
    desc:'Agree on marriage lineage, then ask for their hand. Standing and wealth weigh heavily.', section:'life', group:'life', flow:'choices', cooldownDays:20, handler:'propose' },
  { id:'go_to_town', label:'🏘 Go into town…', order:4,
    desc:'Spend a day at one of the province’s settlements — markets, pulpits, and hiring fairs, as fits your station.', section:'work', group:'work', flow:'choices', cooldownDays:30,
    eligibility:{ reason:'Only wilderness here.', settlementsHere:true }, handler:'go_to_town' },
  { id:'attend_auction', label:'⚖ Attend auction…', order:5,
    section:'realm', group:'realm', flow:'choices',
    visibility:{ flagsNone:['in_prison'] },
    handler:'attend_auction' },
  { id:'take_road', label:'🧭 Take to the road…', order:6,
    section:'life', group:'life', flow:'choices', visibility:{ station:'isFree' }, handler:'take_road' },
  { id:'games_calendar', availableWhileTraveling:true, systems:['tournaments'], label:'🏆 Events calendar…', order:7,
    section:'life', group:'life', flow:'choices', handler:'games_calendar' },
  { id:'host_games', availableWhileTraveling:true, systems:['tournaments'], label:'🏆 Host games…', order:8,
    section:'realm', group:'realm', flow:'choices',
    visibility:{ station:'isLanded' },
    handler:'host_games' },
  { id:'travel_turn_back', commitment:'travel', availableWhileTraveling:true, label:'↩ Turn back toward home', order:9,
    section:'life', group:'life', flow:'no_day', handler:'travel_turn_back' },
  { id:'travel_return_cargo', commitment:'travel', availableWhileTraveling:true, label:'📦 Buy return cargo…', order:10,
    section:'life', group:'life', flow:'choices', handler:'travel_return_cargo' },
  { id:'travel_marriage_residence', commitment:'travel', availableWhileTraveling:true, label:'💍 Stay after marriage…', order:11,
    section:'life', group:'life', flow:'choices', handler:'travel_marriage_residence' },
  { id:'travel_settle_here', commitment:'travel', availableWhileTraveling:true, label:'🏠 Settle here permanently…', order:12,
    section:'life', group:'life', flow:'choices', visibility:{ station:'isFreeUnlanded' }, handler:'travel_settle_here' },
  { id:'frontier_settle_here', commitment:'travel', availableWhileTraveling:true, label:'🛖 Found the frontier homestead…', order:13,
    section:'life', group:'life', flow:'choices', visibility:{ station:'isFreeUnlanded' }, handler:'frontier_settle_here' },
  { id:'retire', label:'👴 Hand over the house…', order:14,
    section:'realm', group:'realm', flow:'choices', handler:'retire' },
  { id:'seek_blessing', label:'🕊 Seek a blessing', order:15,
    section:'faith', group:'faith', flow:'immediate', cooldownDays:90,
    eligibility:{ reason:'The excommunicated may not seek a blessing.', underExcommunication:false },
    handler:'seek_blessing' },
  { id:'seek_absolution', systems:['excommunication'], label:'🕊 Seek absolution…', order:16,
    section:'faith', group:'faith', flow:'choices',
    visibility:{ underExcommunication:true }, handler:'seek_absolution' },
  { id:'papacy', systems:['papacy'], label:'⛪ Papacy & College…', order:17,
    section:'faith', group:'faith', flow:'choices', layoutGroup:'ruler',
    visibility:{ faithSystemsAll:['papacy'], anyOf:[{ station:'isLanded' },
      { careerRoles:['cloister', 'clergy'] }, { holdsBishopric:true }, { papalOffice:true }] },
    handler:'papacy' },
  { id:'restore_papacy', systems:['papacy'], label:'✝ Restore the Papacy…', order:18,
    section:'faith', group:'faith', flow:'choices', layoutGroup:'ruler',
    visibility:{ faithSystemsAll:['papacy'], sovereign:true }, handler:'restore_papacy' },
  { id:'claim_caliphate', label:'☪ Claim the Caliphate…', order:19,
    section:'faith', group:'faith', flow:'choices', layoutGroup:'ruler',
    visibility:{ station:'isRoyal' }, handler:'claim_caliphate' },
  { id:'convert_faith', label:'✝ Convert faith…', order:20,
    section:'faith', group:'faith', flow:'choices', handler:'convert_faith' },
  { id:'adopt_culture', label:'🌍 Adopt a new culture…', order:21,
    section:'life', group:'life', flow:'choices', handler:'adopt_culture' },
  { id:'call_great_holy_war', systems:['great_holy_wars'], label:'📯 Call holy war…', order:22,
    section:'faith', group:'faith', flow:'choices', layoutGroup:'ruler', handler:'call_great_holy_war' },
  { id:'join_great_holy_war', systems:['great_holy_wars'], label:'📯 Answer the holy war…', order:23,
    section:'faith', group:'faith', flow:'choices', layoutGroup:'ruler', handler:'join_great_holy_war' },
  { id:'great_holy_war_status', systems:['great_holy_wars'], label:'⚔ Holy war campaign…', order:24,
    section:'war', group:'war', flow:'choices', layoutGroup:'ruler', handler:'great_holy_war_status' },
  { id:'renew_great_holy_war_vow', systems:['great_holy_wars'], label:'📯 Renew the inherited vow…', order:25,
    section:'faith', group:'faith', flow:'choices', layoutGroup:'ruler', handler:'renew_great_holy_war_vow' },
  { id:'withdraw_great_holy_war', systems:['great_holy_wars'], label:'🏳 Withdraw from holy war…', order:26,
    section:'faith', group:'faith', flow:'choices', layoutGroup:'ruler', handler:'withdraw_great_holy_war' },
  { id:'great_holy_war_settlement', systems:['great_holy_wars'], label:'👑 Enter the settlement council…', order:27,
    section:'war', group:'war', flow:'choices', layoutGroup:'ruler', handler:'great_holy_war_settlement' },
  { id:'give_alms', label:'🕯 Give alms', order:28,
    section:'faith', group:'faith', flow:'immediate', cooldownDays:30, handler:'give_alms' },
  { id:'begin_plot', label:'🕸 Begin a plot…', order:29,
    desc:'Patience, whispers, and a long knife. Occupies your focus until sprung.', section:'life', group:'life', flow:'choices',
    visibility:{ flagsNone:['in_prison'], heldCaptive:false }, handler:'begin_plot' },
  { id:'intrigue_assets', label:'🕸 Intrigue affairs…', order:30,
    desc:'Review an active hostile scheme, captive, or exact leverage.', section:'life', group:'life', flow:'choices', handler:'intrigue_assets' },
  { id:'mediate', label:'🤝 Mediate a quarrel', order:31,
    desc:'Neighbors at odds trust a fair tongue.', section:'life', group:'life', flow:'immediate', cooldownDays:60,
    visibility:{ notStation:'isLanded' }, handler:'mediate' },
  { id:'swear_friend', label:'🔗 Swear brotherhood with {friend}', order:32,
    section:'life', group:'life', flow:'immediate',
    visibility:{ roleStanding:{ role:'friend', min:40 }, flagsNone:['sworn_friend'] }, handler:'swear_friend' },
  { id:'send_envoy', label:'🕊 Send an envoy…', order:33,
    desc:'Offer a peace pact — or, as an independent king or emperor, one defensive alliance.', section:'war', group:'war', flow:'choices', layoutGroup:'ruler',
    visibility:{ station:'rulesRealm', sovereign:true },
    handler:'send_envoy' },
  { id:'foreign_policy', label:'🕊 Foreign policy…', order:34,
    desc:'Direct your court to improve or provoke relations with neighboring sovereigns.', section:'war', group:'war', flow:'choices', layoutGroup:'ruler',
    visibility:{ station:'rulesRealm', sovereign:true },
    handler:'foreign_policy' },
  { id:'better_household', label:'🏠 Better the household…', order:35,
    desc:'Maintain living standards and work outfits, or buy permanent household property.', section:'work', group:'work', flow:'choices',
    visibility:{ landlessLeader:false }, handler:'better_household' },
  { id:'livelihoods', label:'🧰 Work, training & enterprises…', order:36,
    section:'work', group:'work', flow:'choices',
    visibility:{ notStation:'rulesRealm', landlessLeader:false, courtFigure:false }, handler:'livelihoods' },
  { id:'petition_monopoly', label:'📜 Petition for a guild monopoly', order:37,
    section:'work', group:'work', flow:'no_day', cooldownDays:360, requiresTech:'guild_charters',
    visibility:{ churchOfficeOnly:false }, handler:'petition_monopoly' },
  { id:'review_serf_tenure', availableWhileTraveling:true, systems:['manorial_tenure'], alsoUnder:['manorial_tenure','colonate'], label:'📜 Review station & freedom', order:38,
    section:'realm', group:'realm', flow:'choices',
    visibility:{ station:'isSerf' },
    handler:'review_serf_tenure' },
  { id:'review_colonate', availableWhileTraveling:true, systems:['colonate'], alsoUnder:['colonate'], label:'📜 Review estate & freedom', order:94,
    section:'realm', group:'realm', flow:'choices', handler:'review_colonate' },
  { id:'buy_land', label:'🌾 Buy a plot of land…', order:39,
    section:'realm', group:'realm', flow:'choices',
    visibility:{ station:'isFree' },
    handler:'buy_land' },
  { id:'declare_manor', availableWhileTraveling:true, label:'🏡 Declare a manor', order:40,
    section:'realm', group:'realm', flow:'choices',
    visibility:{ station:'isFreeholder', standingProgression:false, landlessRankMax:0 },
    handler:'declare_manor' },
  { id:'found_settlement', availableWhileTraveling:true, label:'🏘 Found a settlement', order:41,
    section:'realm', group:'realm', flow:'choices', cooldownDays:0,
    visibility:{ anyOf:[{ station:'isGentry', standingProgression:false }, { station:'rulesRealm' }] },
    handler:'found_settlement' },
  { id:'petition_barony', availableWhileTraveling:true, label:'📜 Petition for a barony', order:42,
    section:'realm', group:'realm', flow:'choices', cooldownDays:0,
    visibility:{ station:'isGentry', standingProgression:false, landlessRankMax:0 },
    handler:'petition_barony' },
  { id:'bring_council_motion', label:'⚖ Bring a motion before the council…', order:43,
    section:'realm', group:'realm', flow:'choices', handler:'bring_council_motion' },
  { id:'review_industry_hearings', label:'⚖ Review operating-law hearings…', order:104,
    section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler', handler:'review_industry_hearings' },
  { id:'seek_castellany', label:'🏰 Seek appointment as Castellan…', order:44,
    section:'realm', group:'realm', flow:'choices', handler:'seek_castellany' },
  { id:'renew_castellany', label:'🏰 Petition to renew the Castellan appointment', order:45,
    section:'realm', group:'realm', flow:'immediate', handler:'renew_castellany' },
  { id:'resign_castellany', label:'🏰 Resign the Castellan appointment', order:46,
    section:'realm', group:'realm', flow:'immediate', handler:'resign_castellany' },
  { id:'seek_field_command', label:'🚩 Take a field command', order:47,
    section:'war', group:'war', flow:'immediate', handler:'seek_field_command' },
  { id:'hold_court', label:'⚖ Hold court', order:48,
    desc:'Hear petitions and render judgment.', section:'realm', group:'realm', flow:'immediate', cooldownDays:90,
    visibility:{ station:'isLanded', churchOfficeOnly:false },
    handler:'hold_court' },
  { id:'squeeze_taxes', label:'💰 Squeeze the taxes', order:49,
    desc:'Extra silver now; grumbling later.', section:'realm', group:'realm', flow:'immediate', cooldownDays:180,
    visibility:{ station:'isLanded', churchOfficeOnly:false },
    handler:'squeeze_taxes' },
  { id:'grant_monopoly', label:'📜 Grant a guild monopoly…', order:50,
    section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler', requiresTech:'guild_charters',
    visibility:{ station:'isLanded', churchOfficeOnly:false },
    handler:'grant_monopoly' },
  { id:'build', label:'🏗 Raise a building…', order:51,
    section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler', handler:'build' },
  { id:'bishopric', systems:['papacy'], label:'⛪ The Bishopric…', order:52,
    desc:'Review the see, temporalities, civil rent claims, episcopal household, powers, and path to the College of Cardinals.', section:'faith', group:'faith', flow:'choices', layoutGroup:'ruler',
    visibility:{ anyOf:[{ episcopalClaimParty:true }, { holdsBishopric:true }] }, handler:'bishopric' },
  { id:'abbeys', systems:['abbeys'], label:'⛪ Abbeys and patronage…', order:53,
    desc:'Found or endow a religious house, seek an abbacy, and govern its estates, residents and privileges.', section:'faith', group:'faith', flow:'choices', layoutGroup:'ruler',
    visibility:{ ageMin:16, station:'isFree', systemsAll:['abbeys', 'papacy'] }, handler:'abbeys' },
  { id:'visit_diocese', systems:['papacy'], label:'🛤 Visit the diocese', order:54,
    desc:'Review an existing civil rent claim without spending a day, or make a pastoral circuit when no claim is available.', section:'faith', group:'faith', flow:'choices', cooldownDays:180,
    visibility:{ anyOf:[{ episcopalClaimParty:true }, { holdsBishopric:true }] }, handler:'visit_diocese' },
  { id:'ecclesiastical_court', systems:['papacy'], label:'⚖ Hold ecclesiastical court', order:55,
    desc:'Review named ecclesiastical accusations, actual defendants and lawful judgments where supported. Existing civil rent claims retain their separate review.', section:'faith', group:'faith', flow:'choices', cooldownDays:90,
    visibility:{ anyOf:[{ religiousCaseParty:true }, { episcopalClaimParty:true }, { holdsBishopric:true }] },
    handler:'ecclesiastical_court' },
  { id:'convene_synod', systems:['papacy'], label:'📜 Convene a synod', order:56,
    desc:'Gather the clergy for discipline, learning or alms. A competent local bishop can also review the court’s settlement fee.', section:'faith', group:'faith', flow:'immediate', cooldownDays:360,
    visibility:{ anyOf:[{ holdsBishopric:true }, { synodalFeeAgenda:true }] }, handler:'convene_synod' },
  { id:'extraordinary_tithe', systems:['papacy'], label:'💰 Levy an extraordinary tithe', order:57,
    desc:'Collect fully, moderate the demand, or remit it for pastoral standing.', section:'faith', group:'faith', flow:'immediate', cooldownDays:360,
    visibility:{ holdsBishopric:true }, handler:'extraordinary_tithe' },
  { id:'adopt_tech', label:'💡 Technology…', order:58,
    section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler',
    visibility:{ station:'isFree' },
    handler:'adopt_tech' },
  { id:'hold_feast', label:'🍗 Hold a feast', order:59,
    section:'faith', group:'faith', flow:'immediate', cooldownDays:180,
    visibility:{ station:'isLanded' }, eligibility:{ reason:'Too poor to feast anyone.', goldMin:5 },
    handler:'hold_feast' },
  { id:'county_challenge', label:'⚔ Challenge a count', order:60, section:'realm', group:'realm', flow:'choices', cooldownDays:0,
    visibility:{ station:'isBaron' },
    handler:'county_challenge' },
  { id:'county_recognition', label:'📜 Seek county recognition', order:61, section:'realm', group:'realm', flow:'choices', cooldownDays:0,
    visibility:{ station:'rulesRealm', independent:false },
    handler:'county_recognition' },
  { id:'petition_liege', availableWhileTraveling:true, label:'👑 Petition the liege for title', order:62,
    section:'realm', group:'realm', flow:'choices', cooldownDays:0,
    visibility:{ anyOf:[{ landlessCountyRoute:true },
      { stationsAll:['isLanded', 'isBaron'], stationsNone:['isRoyal'], churchOfficeOnly:false, riseRewardByStanding:false },
      { station:'isLanded', notStation:'isRoyal', independent:false, churchOfficeOnly:false, riseRewardByStanding:false }] },
    handler:'petition_liege' },
  { id:'claim_higher_title', availableWhileTraveling:true, label:'👑 Claim a higher dignity', order:63,
    section:'realm', group:'realm', flow:'choices',
    visibility:{ station:'rulesRealm', stationsNone:['isImperial'], standingProgression:false },
    handler:'claim_higher_title' },
  { id:'petition_county', label:'🤝 Petition for a neighbor’s fief…', order:64,
    section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler', cooldownDays:720,
    visibility:{ station:'rulesRealm', independent:false },
    handler:'petition_county' },
  { id:'buy_county', label:'💰 Buy out a weak neighbor…', order:65,
    desc:'Money talks: a small, struggling neighbor sells his county and retires to obscurity.', section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler', cooldownDays:720,
    visibility:{ station:'rulesRealm', independent:false },
    eligibility:{ reason:'Your {term:liege} must at least tolerate you (Standing {liegeStandingMin}+, now {liegeStanding}).',
      liegeStandingMin:20 },
    handler:'buy_county' },
  { id:'settle_waste', label:'🌱 Settle the wasteland…', order:66,
    desc:'Found a new holding on empty land bordering your demesne.', section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler', cooldownDays:360,
    visibility:{ station:'rulesRealm' },
    handler:'settle_waste' },
  { id:'muster_host', label:'🚩 Muster the host', order:67,
    section:'war', group:'war', flow:'choices',
    visibility:{ anyOf:[{ atWar:true }, { holyWarHost:true }] },
    handler:'muster_host' },
  { id:'demuster_host', label:'🏳 De-muster the host', order:68,
    section:'realm', group:'realm', flow:'immediate',
    visibility:{ atWar:true, holyWarHost:false },
    handler:'demuster_host' },
  { id:'hire_mercs', label:'⚔ Hire a mercenary company', order:69,
    section:'war', group:'war', flow:'immediate', cooldownDays:45,
    visibility:{ atWar:true },
    handler:'hire_mercs' },
  { id:'declare_war', label:'⚔ Declare war…', order:70,
    desc:'Compare lawful causes or accept the political cost of a War of Aggression.', section:'war', group:'war', flow:'choices', layoutGroup:'ruler',
    visibility:{ churchOfficeOnly:false, anyOf:[{ station:'isLanded' }, { restorationRight:true }] },
    handler:'declare_war' },
  { id:'raid_expedition', label:'⚔ Launch a raid…', order:71,
    section:'war', group:'war', flow:'choices', layoutGroup:'deeds', handler:'raid_expedition' },
  { id:'abandon_claim', label:'📜 Abandon fabricated claim', order:72,
    section:'realm', group:'realm', flow:'no_day', handler:'abandon_claim' },
  { id:'declare_independence', label:'⚑ Declare independence…', order:73,
    section:'war', group:'war', flow:'choices', layoutGroup:'ruler',
    visibility:{ station:'isLanded', independent:false, churchOfficeOnly:false },
    eligibility:{ reason:'You need at least {prestigeMin} prestige to rally men to your banner (now {prestige}).',
      prestigeMin:200 },
    handler:'declare_independence' },
  { id:'pay_homage', label:'🙇 Pay homage…', order:74,
    desc:'Bend the knee at your liege’s court — or a court above his. (+Standing)', section:'war', group:'war', flow:'choices', layoutGroup:'ruler', cooldownDays:180,
    visibility:{ station:'isLanded', independent:false, atWar:false },
    handler:'pay_homage' },
  { id:'appeal_lord', label:'⚖ Appeal over your liege’s head…', order:75,
    desc:'Carry your suit to a higher lord: escape a harsh liege, or rise under a greater one.', section:'war', group:'war', flow:'choices', layoutGroup:'ruler', cooldownDays:360,
    visibility:{ station:'rulesRealm', independent:false, atWar:false },
    handler:'appeal_lord' },
  { id:'swear_fealty', label:'🤝 Swear fealty…', order:76,
    desc:'Offer your sword and your lands to a higher-ranked neighboring sovereign.', section:'war', group:'war', flow:'choices', layoutGroup:'ruler',
    visibility:{ station:'holdsCounty', atWar:false },
    handler:'swear_fealty' },
  { id:'grant_land', label:'🎁 Grant land…', order:77,
    desc:'Grant a settlement, county or whole duchy. Review the recipient, income and authority transferred before granting.', section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler', handler:'grant_land' },
  { id:'demand_taxes', label:'💰 Demand extraordinary taxes', order:78,
    desc:'Squeeze your vassals for four seasons’ taxes at once. They will not love it.', section:'realm', group:'realm', flow:'immediate', cooldownDays:90,
    visibility:{ vassalsMin:1 },
    handler:'demand_taxes' },
  { id:'revoke_county', label:'📜 Revoke a county…', order:79,
    desc:'Take a fief back from a vassal — by law if he bends, by force if he rises.', section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler',
    visibility:{ vassalsMin:1, atWar:false },
    handler:'revoke_county' },
  { id:'governance', label:'🏛 Governance…', order:80,
    desc:'Your political position, domain, obligations, {term:vassal.other}, institution, and currently available realm actions.',
    section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler',
    visibility:{ governanceEligible:true }, handler:'governance' },
  { id:'the_estates', systems:['estates'], label:'🏛 The Estates…', order:81,
    desc:'The assembled lords of the realm — your voice among them, and the terms of your service: the {term:liege}’s aid, and silver in place of spears.',
    section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler',
    visibility:{ estatesSeat:true }, handler:'the_estates' },
  { id:'coin_credit', label:'💰 Coin & Credit…', order:82,
    section:'work', group:'work', flow:'choices', handler:'coin_credit' },
  { id:'debase_coinage', label:'💰 Debase the coinage…', order:83,
    desc:'Emergency silver for an independent crown — at the price of confidence, standing, and rising prices.', section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler',
    visibility:{ station:'isRoyal', independent:true },
    handler:'debase_coinage' },
  { id:'royal_council', systems:['royal_council'], label:'🏛 The Royal Council…', order:84,
    desc:'Your great officers of the crown — their offices, their tempers, and the weight they throw around.', section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler',
    visibility:{ station:'isRoyal' }, handler:'royal_council' },
  { id:'historical_ambitions', label:'📜 Historical ambitions…', order:85,
    desc:'Establish regional foundations and claim their rewards.',
    section:'realm', group:'realm', flow:'choices',
    visibility:{ station:'rulesRealm' },
    handler:'historical_ambitions' },
  { id:'household_service', label:'🤝 Offer household service…', order:86,
    desc:'Seek a household appointment, review your service or pursue advancement.',
    section:'work', group:'work', flow:'choices',
    visibility:{ landlessLeader:false, courtFigure:false, churchOffice:false }, handler:'household_service' },
  { id:'city_dealings', system:'civic_institutions', label:'🏛 Councils and senates…', order:87,
    desc:'Review city representatives, demands and consent, or negotiate a civic agreement.',
    section:'cities', flow:'choices', visibility:{ cityInstitutions:true }, handler:'city_dealings' },
  { id:'church_dealings', system:'episcopal_sees', label:'✝ Bishoprics and mediation…', order:88,
    desc:'Review living bishops and vacant sees, or seek church mediation and support.',
    section:'church_dealings', flow:'choices', handler:'church_dealings' },
  { id:'religious_activities', label:'Religious activities…', order:89,
    desc:'Review household participation, travel and gifts to local institutions.',
    section:'faith', group:'faith', flow:'choices', handler:'religious_activities' },
  { id:'religious_membership', label:'Religious communities…', order:90,
    desc:'Review your local membership, school affiliation, leadership and scoped recognition.',
    section:'faith', group:'faith', flow:'choices', handler:'religious_membership' },
  { id:'church_council', systems:['church_councils','episcopal_sees'], label:'☧ Convene a church council…', order:91,
    desc:'Review a gathering of living bishops, its treasury cost and local church support before convening it.',
    section:'church_dealings', group:'faith', flow:'choices',
    visibility:{ station:'rulesRealm' }, handler:'church_council' },
  { id:'offices_legitimacy', label:'🏛 Offices and legitimacy…', order:92,
    desc:'Review held offices, seek a scoped appointment, or recognize and contest an imperial claimant.',
    section:'offices', group:'offices', flow:'choices',
    eligibility:{ reason:'You must be free to hold an office.', notStation:'isSerf' },
    handler:'offices_legitimacy', systems:['roman_offices'] },
  { id:'local_kingship', label:'👑 Local kingship…', order:96,
    desc:'Review eligible kin, local interests, succession and the levy and revenue obligations they recognize.',
    section:'local_kingship', group:'realm', flow:'choices',
    visibility:{ localKingship:true }, handler:'local_kingship' },
  { id:'elective_crown', label:'👑 Elective crown…', order:97,
    desc:'Review crown candidates, nominations, political assent, public funds and succession obligations.',
    section:'elective_crown', group:'realm', flow:'choices',
    visibility:{ anyOf:[{ electiveSelection:true }, { station:'rulesRealm', electiveConversion:true }] },
    handler:'elective_crown' },
  { id:'public_administration', label:'🏛 Public administration…', order:95,
    desc:'Review public appointments, productive revenue sources, service, audits and sovereign accession.',
    section:'administration', group:'administration', flow:'choices', handler:'public_administration', systems:['public_offices'] },
  { id:'provincial_continuity', label:'🏛 Provincial continuity…', order:98,
    desc:'Review surviving hereditary rights and an explicit return to royal recognition.',
    section:'realm', group:'realm', flow:'choices',
    visibility:{ provincialContinuity:true }, handler:'provincial_continuity' },
  { id:'mobile_coalition', label:'🐎 Mobile coalition…', order:102, desc:'Review a mobile following, its members, access agreements and conserved people.',
    section:'realm', group:'realm', flow:'choices',
    visibility:{ localFollowing:true }, handler:'mobile_coalition' },
  { id:'ecclesiastical_government', label:'⛪ Ecclesiastical government…', order:103,
    desc:'Lands, peace and the people around a religious ruler, with the legal terms one step away.',
    section:'realm', group:'realm', flow:'choices',
    visibility:{ ecclesiasticalGovernment:true }, handler:'ecclesiastical_government' },
  { id:'civic_government', label:'🏛 Civic government…', order:100,
    desc:'Review public offices, civic qualification, selection, city funds and limited foreign rights.',
    section:'realm', group:'realm', flow:'choices',
    visibility:{ civicGovernment:true }, handler:'civic_government' },
  { id:'civic_constitution', label:'🏛 Review civic constitution…', order:101,
    desc:'Review founding magistrates, current authority, public money and private property before adopting a civic constitution.',
    section:'realm', group:'realm', flow:'choices',
    visibility:{ civicConstitution:true }, handler:'civic_constitution' },
  { id:'community_assembly', label:'🏛 Local assembly…', order:99,
    desc:'Review the local mandate, represented interests and reserved decisions.',
    section:'realm', group:'realm', flow:'choices',
    visibility:{ communityAssembly:true }, handler:'community_assembly' },
  { id:'seek_station', availableWhileTraveling:true, label:'🏛 Seek station recognition', order:93,
    section:'realm', group:'realm', flow:'choices',
    visibility:{ landlessRankMax:0, anyOf:[{ station:'isLanded' }, { headsFollowing:'none' }] },
    handler:'seek_station' },
  { id:'feast_followers', label:'🛡 Feast your followers', order:105,
    desc:'Feed your followers well at your own table. Guests who like what they see may swear to you too.',
    section:'life', group:'life', flow:'immediate', cooldownDays:180, spendsDay:true,
    visibility:{ ageMin:16, followers:{ min:0 } }, handler:'declarative_deed' },
  { id:'gift_followers', label:'🛡 Give gifts to your followers', order:106,
    desc:'Give weapons, cloaks and silver. Followers remember gifts for some years, and they count when an heir takes over.',
    section:'life', group:'life', flow:'immediate', cooldownDays:90, spendsDay:true,
    visibility:{ ageMin:16, followers:{ min:1 } }, handler:'declarative_deed' },
  { id:'host_followers_kin', label:'🛡 Host your kin', order:107,
    desc:'Give your kin and their friends a place by your fire. Some of them choose to stay and serve you.',
    section:'life', group:'life', flow:'immediate', cooldownDays:360, spendsDay:true,
    visibility:{ ageMin:16, followers:{ min:0 } }, handler:'declarative_deed' },
  { id:'early_kingdom', label:'👑 Your kingdom…', order:108,
    desc:'See your warband, where your court stays, the shares of your heirs and the brother kings.',
    section:'realm', group:'realm', flow:'choices', layoutGroup:'ruler',
    visibility:{ royalKingdom:true }, handler:'early_kingdom' }
];

/* Ordered daily work operations; resources and Standing are seasonal rates. */
FBDATA.focusRoutines = {
  /* Commoner and career focuses. */
  "study": [
    {
      "kind": "training",
      "chance": 0.5,
      "skills": [
        "lea",
        "ste",
        "dip"
      ]
    }
  ],
  "play": [
    {
      "kind": "health",
      "amount": 0.012
    },
    {
      "kind": "training",
      "chance": 0.3,
      "sexSkills": {
        "f": "dip",
        "m": "mar"
      }
    }
  ],
  "rest": [
    {
      "kind": "health",
      "amount": 0.014
    }
  ],
  "pray": [
    {
      "kind": "resource",
      "resource": "piety",
      "base": 3,
      "terms": [
        {
          "kind": "trait",
          "id": "prayerPiety"
        }
      ]
    },
    {
      "kind": "standing",
      "role": "priest",
      "create": false,
      "amount": 2
    }
  ],
  "militia": [
    {
      "kind": "training",
      "chance": 0.6,
      "skill": "mar"
    }
  ],
  "work_land": [
    {
      "kind": "resource",
      "resource": "gold",
      "balanceRange": "freeWage",
      "terms": [
        {
          "kind": "flag",
          "id": "own_ox",
          "amount": 1
        }
      ]
    }
  ],
  "market": [
    {
      "kind": "resource",
      "resource": "gold",
      "base": 1,
      "terms": [
        {
          "kind": "skill",
          "id": "ste",
          "divisor": 3
        }
      ]
    },
    {
      "kind": "training",
      "chance": 0.35,
      "skill": "ste"
    }
  ],
  "keep_house": [
    {
      "kind": "resource",
      "resource": "gold",
      "base": 1,
      "terms": [
        {
          "kind": "skill",
          "id": "ste",
          "divisor": 3
        }
      ]
    },
    {
      "kind": "training",
      "chance": 0.4,
      "skills": [
        "ste",
        "dip"
      ]
    }
  ],
  "drill": [
    {
      "kind": "resource",
      "resource": "gold",
      "base": 1
    },
    {
      "kind": "training",
      "chance": 0.7,
      "skill": "mar"
    }
  ],
  "stand_guard": [
    {
      "kind": "resource",
      "resource": "gold",
      "base": 2
    },
    {
      "kind": "standing",
      "role": "lord",
      "create": false,
      "amount": 2
    }
  ],
  "copy_books": [
    {
      "kind": "resource",
      "resource": "piety",
      "base": 2
    },
    {
      "kind": "training",
      "chance": 0.6,
      "skill": "lea"
    },
    {
      "kind": "trait",
      "id": "literate",
      "chance": 0.6
    }
  ],
  "serve_church": [
    {
      "kind": "resource",
      "resource": "piety",
      "base": 4
    },
    {
      "kind": "resource",
      "resource": "prestige",
      "base": 2
    },
    {
      "kind": "countySupport",
      "amount": 2
    }
  ],
  "craft_work": [
    {
      "kind": "resource",
      "resource": "gold",
      "range": [
        2,
        5
      ],
      "terms": [
        {
          "kind": "flag",
          "id": "guild_member",
          "amount": 1
        },
        {
          "kind": "specialization",
          "id": "focusGold"
        }
      ]
    },
    {
      "kind": "training",
      "chance": 0.3,
      "skill": "ste"
    }
  ],
  "keep_records": [
    {
      "kind": "resource",
      "resource": "gold",
      "base": 2,
      "terms": [
        {
          "kind": "skill",
          "id": "ste",
          "divisor": 4
        },
        {
          "kind": "skill",
          "id": "lea",
          "divisor": 8
        },
        {
          "kind": "specialization",
          "id": "focusGold"
        }
      ]
    },
    {
      "kind": "standing",
      "role": "administration",
      "create": false,
      "amount": 0,
      "specialization": "focusStanding"
    },
    {
      "kind": "training",
      "chance": 0.35,
      "skills": [
        "ste",
        "lea"
      ]
    }
  ],
  "practice_physic": [
    {
      "kind": "resource",
      "resource": "gold",
      "base": 1,
      "terms": [
        {
          "kind": "skill",
          "id": "lea",
          "divisor": 3
        },
        {
          "kind": "specialization",
          "id": "focusGold"
        }
      ]
    },
    {
      "kind": "training",
      "chance": 0.45,
      "skill": "lea"
    }
  ],
  "scholarly_work": [
    {
      "kind": "resource",
      "resource": "gold",
      "base": 0.5,
      "terms": [
        {
          "kind": "skill",
          "id": "lea",
          "divisor": 10
        },
        {
          "kind": "specialization",
          "id": "focusGold"
        }
      ]
    },
    {
      "kind": "resource",
      "resource": "prestige",
      "base": 0,
      "terms": [
        {
          "kind": "specialization",
          "id": "focusPrestige"
        }
      ]
    },
    {
      "kind": "research",
      "base": 1,
      "terms": [
        {
          "kind": "skill",
          "id": "lea",
          "divisor": 10,
          "cap": 2
        },
        {
          "kind": "specialization",
          "id": "focusResearch"
        }
      ]
    },
    {
      "kind": "training",
      "chance": 0.5,
      "skill": "lea"
    }
  ],
  /* Household service work while an appointment is active, otherwise the
     serf's harvest with its injury risk (numbers in actionPolicies.toil). */
  "toil": [
    {
      "kind": "householdService"
    },
    {
      "kind": "serfHarvest",
      "balanceRange": "serfWage",
      "policy": "toil"
    }
  ],
  "trade_run": [
    {
      "kind": "stockTrading",
      "policy": "trade_run"
    }
  ],

  /* Noble, ruler, church and situational focuses. */
  lead_followers:[{ kind:'followers', amount:6 }, { kind:'training', chance:0.3, skills:['mar', 'dip'] }],
  "manage_manor": [
    {
      "kind": "resource",
      "resource": "gold",
      "balanceRange": "manorIncome",
      "terms": [
        {
          "kind": "skill",
          "id": "ste",
          "divisor": 4
        }
      ]
    }
  ],
  "serve_lord": [
    {
      "kind": "standing",
      "role": "lord",
      "create": true,
      "amount": 6
    },
    {
      "kind": "resource",
      "resource": "prestige",
      "base": 2
    },
    {
      "kind": "training",
      "chance": 0.3,
      "skill": "dip"
    }
  ],
  "train_arms": [
    {
      "kind": "training",
      "chance": 0.6,
      "skill": "mar"
    }
  ],
  "shepherd_diocese": [
    {
      "kind": "resource",
      "resource": "piety",
      "base": 4
    },
    {
      "kind": "countySupport",
      "amount": 2
    },
    {
      "kind": "training",
      "chance": 0.35,
      "skill": "lea"
    }
  ],
  "courtly_graces": [
    {
      "kind": "standing",
      "role": "liegeOrLord",
      "create": true,
      "amount": 4
    },
    {
      "kind": "resource",
      "resource": "prestige",
      "base": 2,
      "terms": []
    },
    {
      "kind": "training",
      "chance": 0.5,
      "skill": "dip"
    }
  ],
  "administer_temporalities": [
    {
      "kind": "resource",
      "resource": "gold",
      "base": 0,
      "terms": [
        {
          "kind": "income",
          "id": "bishopric",
          "factor": 0.15
        }
      ]
    },
    {
      "kind": "standing",
      "role": "liege",
      "create": false,
      "amount": 2
    },
    {
      "kind": "training",
      "chance": 0.3,
      "skill": "ste"
    }
  ],
  "govern": [
    {
      "kind": "resource",
      "resource": "gold",
      "base": 0,
      "terms": [
        {
          "kind": "income",
          "id": "tax",
          "factor": 0.15
        }
      ]
    },
    {
      "kind": "countySupport",
      "amount": 3
    },
    {
      "kind": "training",
      "chance": 0.25,
      "skill": "ste"
    }
  ],
  "patronize": [
    {
      "kind": "researchPatronage",
      "base": 2,
      "terms": [
        {
          "kind": "skill",
          "id": "lea",
          "divisor": 10,
          "cap": 3
        }
      ]
    },
    {
      "kind": "resource",
      "resource": "gold",
      "base": -2,
      "terms": []
    },
    {
      "kind": "training",
      "chance": 0.3,
      "skill": "lea"
    }
  ],
  /* The host the player leads, then Martial training. */
  lead_host:[{ kind:'fieldCommand', standing:4, trainingChance:0.5, skill:'mar' }],
  /* The player's plot, with Intrigue for its power and training. */
  scheming:[{ kind:'plotProgress', powerBase:2, powerSkillDivisor:3, trainingChance:0.25,
    discoveryCap:0.3, discoveryBase:0.12, exposureFactor:0.06, skill:'int' }],

  /* Command focuses for leaders of a following. */
  ride_columns:[{ kind:'hostReadiness' }, { kind:'training', chance:0.4, skill:'mar' }],
  hold_council:[{ kind:'memberSupport', amount:6 }, { kind:'superiorStanding', amount:4 },
    { kind:'captainLoyalty', amount:6 }, { kind:'training', chance:0.5, skill:'dip' }],
  hunt_with_guard:[{ kind:'resource', resource:'prestige', base:2 }, { kind:'training', chance:0.6, skill:'mar' }],

  /* Devotion and rest focuses by role. */
  "ruler_devotion": [
    { "kind": "resource", "resource": "piety", "base": 4, "terms": [{ "kind": "trait", "id": "prayerPiety" }] },
    { "kind": "resource", "resource": "prestige", "base": 1 },
    { "kind": "standing", "role": "faithHeadOrBishop", "create": false, "amount": 2 }
  ],
  "ruler_hunt": [
    { "kind": "health", "amount": 0.012 },
    { "kind": "resource", "resource": "prestige", "base": 1 },
    { "kind": "training", "chance": 0.15, "skill": "mar" }
  ],
  "gentry_devotion": [
    { "kind": "resource", "resource": "piety", "base": 3, "terms": [{ "kind": "trait", "id": "prayerPiety" }] },
    { "kind": "standing", "role": "liegeOrLord", "create": false, "amount": 2 }
  ],
  "gentry_hunt": [
    { "kind": "health", "amount": 0.012 },
    { "kind": "resource", "resource": "prestige", "base": 0.5 },
    { "kind": "training", "chance": 0.15, "skill": "mar" }
  ],
  "clergy_devotion": [
    { "kind": "resource", "resource": "piety", "base": 5, "terms": [{ "kind": "trait", "id": "prayerPiety" }] },
    { "kind": "training", "chance": 0.3, "skill": "lea" },
    { "kind": "standing", "role": "localBishop", "create": false, "amount": 1 }
  ],
  "clergy_retreat": [
    { "kind": "health", "amount": 0.014 },
    { "kind": "resource", "resource": "piety", "base": 1 }
  ],
  "leader_devotion": [
    { "kind": "resource", "resource": "piety", "base": 3, "terms": [{ "kind": "trait", "id": "prayerPiety" }] },
    { "kind": "resource", "resource": "prestige", "base": 1 }
  ],
  "camp_rest": [
    { "kind": "health", "amount": 0.014 },
    { "kind": "memberSupport", "amount": 1 }
  ],
};

/* Ordered focus successors, one block per kind of focus. When a role change
   hides the saved focus, the first record that lists it in from and whose
   focus is offered takes its place, before the focus held before a war and
   the default focus (FB.validateFocus). */
FBDATA.focusSuccessors = [
  /* Devotion and rest by role. */
  { id:'devotion_of_rule', from:['pray', 'gentry_devotion', 'clergy_devotion', 'leader_devotion'], focus:'ruler_devotion' },
  { id:'devotion_of_gentry', from:['pray', 'ruler_devotion', 'clergy_devotion', 'leader_devotion'], focus:'gentry_devotion' },
  { id:'devotion_of_clergy', from:['pray', 'ruler_devotion', 'gentry_devotion', 'leader_devotion'], focus:'clergy_devotion' },
  { id:'devotion_of_camp', from:['pray', 'ruler_devotion', 'gentry_devotion', 'clergy_devotion'], focus:'leader_devotion' },
  { id:'devotion_of_commoner', from:['ruler_devotion', 'gentry_devotion', 'clergy_devotion', 'leader_devotion'], focus:'pray' },
  { id:'rest_of_rule', from:['rest', 'gentry_hunt', 'clergy_retreat', 'camp_rest'], focus:'ruler_hunt' },
  { id:'rest_of_gentry', from:['rest', 'ruler_hunt', 'clergy_retreat', 'camp_rest'], focus:'gentry_hunt' },
  { id:'rest_of_clergy', from:['rest', 'ruler_hunt', 'gentry_hunt', 'camp_rest'], focus:'clergy_retreat' },
  { id:'rest_of_camp', from:['rest', 'ruler_hunt', 'gentry_hunt', 'clergy_retreat'], focus:'camp_rest' },
  { id:'rest_of_commoner', from:['ruler_hunt', 'gentry_hunt', 'clergy_retreat', 'camp_rest'], focus:'rest' },
];

FBDATA.deedEvents = {
  "seek_blessing": "seek_blessing",
  "hold_court": "hold_court_event",
  "visit_diocese": "bishop_visit_diocese",
  "ecclesiastical_court": "bishop_ecclesiastical_court",
  "extraordinary_tithe": "bishop_extraordinary_tithe",
  "hold_feast": "court_feast"
};

/* Small transactions share the existing effect and event interpreter. */
FBDATA.deedRoutines = {
  /* Work and life deeds. */
  scheme_rival:{
    chance:{ base:0.35, terms:[{kind:'skill',id:'int',perPoint:0.03},{kind:'standing',role:'rival',divisor:500}] },
    success:{ effects:{prestige:4}, training:{skill:'int',chance:0.5}, standing:{role:'rival',create:false,amount:-10}, rivalHeat:10,
      message:{key:'news.action.scheme_rival_success',text:'Your quiet work costs {name} dearly.',role:'rival'} },
    failure:{ effects:{prestige:-4}, rivalHeat:14,
      message:{key:'news.action.scheme_rival_failure',text:'The scheme unravels, and fingers point at you.'} },
    policyFields:{ successBase:'chance.base', skillChance:'chance.terms.0.perPoint', standingDivisor:'chance.terms.1.divisor',
      trainingChance:'success.training.chance', successPrestige:'success.effects.prestige', successStanding:'success.standing.amount',
      successHeat:'success.rivalHeat', failureHeat:'failure.rivalHeat', failurePrestige:'failure.effects.prestige' }
  },
  swear_friend:{ effects:{setFlag:'sworn_friend',prestige:4,opinion:{role:'friend',amt:20}},
    message:{key:'news.action.brotherhood',text:'Swore an oath of brotherhood.'} },
  feast_followers:{ costs:{gold:10}, effects:{followers:{count:1,loyalty:10}},
    message:{key:'news.action.feast_followers',text:'🛡 You feasted your followers.'} },
  gift_followers:{ costs:{gold:20}, effects:{followers:{loyalty:12,gifts:10}},
    message:{key:'news.action.gift_followers',text:'🛡 You gave gifts to your followers.'} },
  host_followers_kin:{ costs:{gold:8}, effects:{followers:{count:3,loyalty:2}},
    message:{key:'news.action.host_followers_kin',text:'🛡 Your kin and their friends stayed as your guests.'} },
  /* Chance deeds: a success roll with a skill term, then the branch's training
     roll, effects, Standing, event and news. policyFields keeps the former
     actionPolicies fields of the same id working for older mods. */
  mediate:{
    chance:{ base:0.4, terms:[{kind:'skill',id:'dip',perPoint:0.03}] },
    success:{ effects:{prestige:3,popularOpinion:3}, training:{skill:'dip',chance:0.6},
      message:{key:'news.action.mediate_success',text:'🤝 Your judgment mends a feud; both houses owe you thanks.'} },
    failure:{ effects:{prestige:-2},
      message:{key:'news.action.mediate_failure',text:'🤝 Both sides leave angrier — at each other, and at you.'} },
    policyFields:{ successBase:'chance.base', skillChance:'chance.terms.0.perPoint', trainingChance:'success.training.chance',
      successPrestige:'success.effects.prestige', successOpinion:'success.effects.popularOpinion', failurePrestige:'failure.effects.prestige' }
  },

  /* Faith and church deeds. */
  give_alms:{ costs:{gold:10}, effects:{piety:8,popularOpinion:3},
    message:{key:'news.action.alms',text:'🕯 Gave alms to the poor.'} },
  convene_synod:{ costs:{gold:10}, queueEvent:'bishop_synod' },

  /* Realm and war deeds. An operation names a trusted engine transaction
     with its own protected guard (js/actions.js, DEED_OPERATIONS). */
  squeeze_taxes:{ income:{kind:'tax',factor:0.8,minimum:4}, effects:{popularOpinion:-6} },
  hire_mercs:{ costs:{gold:15}, operation:'mercenary_company' },
  demand_taxes:{ operation:'extraordinary_taxes' },
  renew_castellany:{ operation:'castellan_renewal' },
  resign_castellany:{ operation:'castellan_resignation' },
  seek_field_command:{ operation:'contingent_command' },
  demuster_host:{ operation:'host_demobilization' },
  abandon_claim:{ operation:'claim_renunciation' },

  /* Government and sheet deeds. */
};

/* Ordered default focus records, one block per kind of household. The first
   record whose conditions pass names the wanted focus; when that focus is not
   offered, the fallback_focus rule chooses instead. */
FBDATA.focusDefaults = [
  /* Command focuses for leaders of a following. */

  /* Leaders and landless court figures. A leader of a following rides among
     the columns; a rank held without land and below gentry attends the
     lord's hall. Gentry keep the manor below. */
  { id:'following_command', focus:'ride_columns', conditions:{ ageMin:16, rolesAny:['following_leader'] } },
  { id:'court_rank_service', focus:'serve_lord',
    conditions:{ ageMin:16, rolesAny:['landless_rank_holder'], notStation:'isGentle' } },

  /* Devotion and rest by role. */

  /* Commoner, career, noble and church defaults. */
  { id:'childhood_study', focus:'study', conditions:{ ageMax:15 } },
  { id:'afield_drill', focus:'drill', conditions:{ afield:true } },
  { id:'appointed_service', focus:'toil', conditions:{ householdServiceReady:true } },
  { id:'abbey_house', focus:'serve_church', conditions:{ abbeyOnly:true } },
  { id:'see_only', focus:'shepherd_diocese', conditions:{ bishopricOnly:true } },
  { id:'landed_rule', focus:'govern', conditions:{ station:'isLanded' } },
  { id:'gentry_manor', focus:'manage_manor', conditions:{ station:'isGentry' } },
  { id:'cloister_copying', focus:'copy_books', conditions:{ careerRoles:['cloister'] } },
  { id:'clergy_service', focus:'serve_church', conditions:{ careerRoles:['clergy'] } },
  { id:'levy_practice', focus:'militia', conditions:{ careerRoles:['arms'], levyService:true } },
  { id:'records_career', focus:'keep_records', conditions:{ professions:['administration'] } },
  { id:'physic_career', focus:'practice_physic', conditions:{ professions:['physician'] } },
  { id:'scholar_career', focus:'scholarly_work', conditions:{ professions:['scholar'] } },
  { id:'bound_fieldwork', focus:'toil', conditions:{ primaryCareerRoles:['labor'], station:'isSerf' } },
  { id:'free_fieldwork', focus:'work_land', conditions:{ primaryCareerRoles:['labor'] } },
  { id:'craft_bench', focus:'craft_work', conditions:{ primaryCareerRoles:['craft'] } },
  { id:'trade_ventures', focus:'trade_run', conditions:{ primaryCareerRoles:['trading'] } },
  /* Martial training is men's work; women keep the court or the household. */
  { id:'gentle_arms_lady', focus:'courtly_graces', conditions:{ primaryCareerRoles:['arms'], sex:'f', station:'isGentle' } },
  { id:'arms_household', focus:'keep_house', conditions:{ primaryCareerRoles:['arms'], sex:'f' } },
  { id:'arms_drill', focus:'drill', conditions:{ primaryCareerRoles:['arms'] } },
  { id:'gentle_noble_lady', focus:'courtly_graces', conditions:{ primaryCareerRoles:['noble'], sex:'f', station:'isGentle' } },
  { id:'noble_household', focus:'keep_house', conditions:{ primaryCareerRoles:['noble'], sex:'f' } },
  { id:'noble_training', focus:'train_arms', conditions:{ primaryCareerRoles:['noble'] } },
];

/* Policy values for canonical stateful work and social transactions. */
FBDATA.actionPolicies = {
  "toil": {
    "injuryChance": 0.1,
    "injuryHealth": 1
  },
  "trade_run": {
    "successBase": 0.55,
    "skillChance": 0.015,
    "profitBase": 9,
    "profitSkillDivisor": 2,
    "loss": 6,
    "stockThreshold": 10,
    "poorStockFactor": 0.3,
    "minimum": 0.5,
    "trainingChance": 0.4
  }
};

/* What-now nudges (docs/designs/guidance.md). When a young campaign stalls
   (time paused with no input for a while, or a long run of days with no
   deed or focus chosen), the first rule here whose conditions hold and
   whose target is usable now is suggested once, pointing at that target.
   when: an event trigger (docs/MODDING.md), checked without consuming
   randomness. stall: 'paused' or 'drift' limits a rule to one kind of stall.
   Target, exactly one: deed (a usable deed id), focus (a focus id the player
   can choose and does not already have), goal (a list of current-goal
   sources: checklist, opening, agenda, rank) or play (the Play button). */
FBDATA.stallNudges = [
  { id:'rest_when_hurt', when:{ healthMax:40 }, focus:'rest',
    text:'💡 Your health is low. Choose Rest and mend as your daily focus until you recover.' },
  { id:'work_for_coin', when:{ goldMax:2 }, focus:'toil',
    text:'💡 Your purse is nearly empty. Choose this daily work as your focus to earn coin each day.' },
  { id:'earn_options', when:{ goldMax:2 }, deed:'livelihoods',
    text:'💡 Your purse is nearly empty. Work, training & enterprises lists the ways you can earn more.' },
  { id:'follow_goal', goal:['checklist', 'opening', 'agenda'],
    text:'💡 Not sure what to do next? Your current goal is shown above Play: tap it to go where it advances.' },
  { id:'seek_match', when:{ married:false, minAge:16 }, deed:'seek_match',
    text:'💡 You are unmarried. Seek a match to start a family and secure an heir.' },
  { id:'visit_town', deed:'go_to_town',
    text:'💡 Go into town and choose what to do there: each visit can bring coin, company or news.' },
  { id:'follow_rank', goal:['rank'],
    text:'💡 Your current goal, shown above Play, is your next step up in rank: tap it to see what it needs.' },
  { id:'press_play', stall:'paused', play:true,
    text:'💡 Time is paused. Press Play to let the days pass: your daily focus works each day and the world brings events to you.' }
];

/* What the player can do about the weather (js/weather.js). Each deed runs the
   weather_action operation and is listed only while next season's forecast calls
   for it: forecastKinds names the kinds it answers, and none means any bad season
   (a harvest below 1 or a hardship for hosts). A mod changes an action by supplying
   a complete declarative deed with its own routine. Prayers for rain are the
   prayer_for_rain religious activity (data/religious_activities.js). The
   modifier ids are county modifiers (data/modifiers.js). provisions buys units
   of the staple from the local market at unitCost gold each times the local
   price; relief_give is a public distribution of multiple times the least the
   treasury may give; relief_ask asks the lord to make his early; granary only
   points at the buildings with the buildingRole that give famine protection. */
(function () {
  'use strict';
  function weatherDeed(deed, routine) {
    deed.handler = 'declarative_deed'; deed.flow = 'no_day'; deed.spendsDay = false;
    deed.visibility = { ageMin:16 };
    FBDATA.deeds.push(deed);
    FBDATA.deedRoutines[deed.id] = routine;
  }
  weatherDeed({ id:'weather_lay_in_provisions', label:'🌾 Lay in provisions', order:8410,
    desc:'A hard season is forecast. Buy grain from the local market now, before the price rises.',
    section:'work', group:'work', cooldownDays:90 },
    { operation:'weather_action', weatherAction:{ kind:'provisions', units:60, unitCost:0.1125,
      modifier:'weather_provisions_laid_in' } });
  weatherDeed({ id:'weather_give_relief', label:'🍞 Give relief before the season', order:8411,
    desc:'A hard season is forecast. Make a public distribution now, while your people can still be helped.',
    section:'realm', group:'realm', cooldownDays:0 },
    { operation:'weather_action', weatherAction:{ kind:'relief_give', multiple:1,
      modifier:'weather_relief' } });
  weatherDeed({ id:'weather_ask_relief', label:'🍞 Ask your lord for relief', order:8412,
    desc:'A hard season is forecast. Petition your lord to open his public distribution early.',
    section:'life', group:'life', cooldownDays:0 },
    { costs:{ gold:2 }, operation:'weather_action', weatherAction:{ kind:'relief_ask',
      modifier:'weather_relief' } });
  weatherDeed({ id:'weather_check_granaries', label:'🌾 Look to the granaries', order:8413,
    desc:'A hard season is forecast. See which granaries stand ready, and which county still lacks one.',
    section:'work', group:'work', cooldownDays:30 },
    { operation:'weather_action', weatherAction:{ kind:'granary', buildingRole:'food_store' } });
})();
