/* =========================================================================
   Fallowborn — livelihoods: careers, apprenticeship, guilds, enterprises.
   Display fields are localized by id; simulation fields stay locale-neutral.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

/* Exact, deterministic terms offered when a serf asks the current lord for
   freedom. Display prose belongs to the UI; these records are simulation
   semantics and saved offers freeze their calculated values. */
FBDATA.freedomTerms = [
  { id:'cash_standard', minStanding:20, maxStanding:39,
    priceFactor:1, serviceDays:0 },
  { id:'cash_favored', minStanding:40, maxStanding:59,
    priceFactor:0.75, serviceDays:0 },
  { id:'cash_service', minStanding:60, maxStanding:100,
    priceFactor:0.50, serviceDays:90 }
];
FBDATA.freedomBargaining = {
  petitionMinStanding:20,
  offerDays:180,
  petitionCooldownDays:360,
  finalServiceDays:90
};

/* Every way out of bondage. `route` is a permanent saved id. A row without
   terms is a standard route and is open to every household whose rise path
   lists no routes of its own. A row with terms is open only where a rise path
   lists it under `freedom.routes`; the path may change its name, text and
   terms. `event:true` lets an event grant the route with the serfFreedom
   effect. The kinds and their terms are described in js/rise_freedom.js. */
FBDATA.freedomRoutes = [
  { route:'purchase', kind:'outright', lawful:true },
  { route:'manumission', kind:'petition', lawful:true },
  { route:'old_custom', kind:'custom_judgment', lawful:true, event:true },
  { route:'flight', kind:'escape', lawful:false, event:true },
  { route:'military_service', kind:'released_career', lawful:true },
  { route:'ordination', kind:'released_career', lawful:true },
  { route:'freedom_contract', kind:'installments', lawful:true,
    terms:{ minStanding:0, priceFactor:1.2, parts:6, partDays:180, graceDays:90 },
    reward:{ prestige:15, piety:5, familyStanding:20 } },
  { route:'earned_service', kind:'served_term', lawful:true,
    terms:{ minStanding:20, serviceDays:2160 },
    reward:{ prestige:10, familyStanding:10 } },
  { route:'brave_act', kind:'brave_deed', lawful:true, event:true,
    terms:{ minStanding:0, flag:'brave_for_master' },
    reward:{ prestige:20, familyStanding:10 } },
  { route:'masters_gift', kind:'free_gift', lawful:true, event:true,
    terms:{ minStanding:70 },
    reward:{ prestige:10, piety:5, familyStanding:10 } },
  { route:'masters_will', kind:'by_will', lawful:true,
    terms:{ minStanding:45 },
    reward:{ prestige:5, familyStanding:10 } },
  { route:'freed_client', kind:'client_tie', lawful:true, event:true,
    terms:{ minStanding:35, priceFactor:0.5, patron:{ eventId:'patron_duty',
      dutyDays:360, gift:3, helpDays:1080, help:15, helpStanding:20, helpCost:5, endStanding:30 } },
    reward:{ prestige:10, piety:5, familyStanding:20 } }
];

/* Religious houses own their endowments separately from family property. */
FBDATA.abbeys = {
  maxHouses:12, foundationCost:160, foundationCapital:80,
  donation:100, capitalYield:0.05, existingRent:12, upkeep:4,
  allowance:6, residentUpkeep:2, residentCapacity:3,
  electionCooldown:360, invitationCooldown:180, vacancyDays:360,
  guestDays:360, pupilDays:720, privilegeCost:30,
  /* Effect sizes shared by the engine and its review text. */
  disputeLoss:2, electionPrestige:15, foundationPrestige:10,
  endowmentPiety:8, endowmentSupport:5, dismissStanding:5, refugeStanding:10,
  privilegeIncome:2, privilegePrestige:20, privilegeTroops:20,
  actions:{
    rents:{ kind:'rents', name:'Manage rents', cost:0, days:360, treasury:8, support:-8 },
    school:{ kind:'school', name:'Fund schooling', cost:8, days:180, support:5, learning:1 },
    relief:{ kind:'relief', name:'Distribute relief', cost:10, days:180, support:8, popular:3, piety:3 },
    mediate:{ kind:'mediate', name:'Mediate disputes', cost:4, days:180, support:4, prestige:6, standing:4, lordStanding:5 },
    patronage:{ kind:'patronage', name:'Solicit an endowment', cost:4, days:360, capital:20, prestige:4, standing:2 },
    defend:{ kind:'defend', name:'Defend the charter', chance:{ base:.45,diplomacy:.02,privilege:.15,min:.25,max:.9 }, cost:12, days:0, support:8, lordStanding:-5,
      failLoss:8, failSupport:-8, failLordStanding:-10 },
    concede:{ kind:'concede', name:'Concede the dispute', cost:8, days:0, support:-5, lordStanding:8 }
  }
};

/* Religious progression is character state keyed by path id and a legacy
   numeric rank index. Baseline rank order is therefore a compatibility
   boundary even though every rank also has its own stable id. */
FBDATA.religiousPaths = {
  /* Ordinary participation grants neither scholarly nor priestly office.
     Specialist admission and recognition belong to institution contracts. */
  rabbanite_lay: {
    kind:'lay', faiths:['rabbanite'],
    ranks:[{ id:'participant', name:'Community Participant', pietyYield:0 }]
  },
  karaite_lay: {
    kind:'lay', faiths:['karaite'],
    ranks:[{ id:'participant', name:'Community Participant', pietyYield:0 }]
  },
  samaritan_lay: {
    kind:'lay', faiths:['samaritan'],
    ranks:[{ id:'participant', name:'Community Participant', pietyYield:0 }]
  },
  late_antique_lay: {
    kind:'lay', faiths:['nicene','homoian','chalcedonian','miaphysite','east_syriac'],
    ranks:[
      { id:'faithful', name:'Faithful', pietyYield:0 },
      { id:'almsgiver', name:'Almsgiver', age:16, piety:10, gold:5,
        prestigeGain:2, pietyYield:0.25 },
      { id:'local_patron', name:'Local Church Patron', age:18, piety:45,
        gold:35, prestigeGain:6, pietyYield:0.5 }
    ]
  },
  late_antique_monastic: {
    kind:'vocation', faiths:['nicene','homoian','chalcedonian','miaphysite','east_syriac'],
    professions:['monk'],
    ranks:[
      { id:'novice', name:'Novice', pietyYield:0.25 },
      { id:'professed', name:'Professed Brother', name_f:'Professed Sister',
        age:16, years:2, learning:4, piety:25,
        prestigeGain:3, pietyYield:0.5 },
      { id:'abbot', name:'Abbot', name_f:'Abbess', age:24, years:10,
        learning:9, piety:100, prestige:40, prestigeGain:15,
        pietyYield:1.5, station:2, tier:2, flag:'abbot' }
    ]
  },
  late_antique_clerical: {
    kind:'vocation', faiths:['nicene','homoian','chalcedonian','miaphysite','east_syriac'],
    professions:['priest'],
    ranks:[
      { id:'clerk', name:'Lector', pietyYield:0.25 },
      { id:'deacon', name:'Deacon', age:19, years:3, learning:5,
        piety:30, prestigeGain:4, pietyYield:0.75 },
      { id:'priest', name:'Presbyter', age:24, years:5, learning:7,
        piety:50, prestigeGain:7, pietyYield:1, station:1 },
      { id:'bishop', name:'Bishop', age:30, years:14, learning:12,
        piety:160, prestige:80, prestigeGain:25, pietyYield:2.5,
        station:3, tier:3, flag:'bishop', maleOnly:true }
    ]
  },
  catholic_lay: {
    kind:'lay', faiths:['catholic'], systems:['papacy'],
    ranks:[
      { id:'parishioner', name:'Parishioner', pietyYield:0 },
      { id:'almsgiver', name:'Almsgiver', age:16, piety:10, gold:5,
        prestigeGain:2, pietyYield:0.25 },
      { id:'pilgrim', name:'Pilgrim', age:16, piety:30, gold:20,
        prestigeGain:5, pietyYield:0.5 },
      { id:'church_patron', name:'Church Patron', age:18, piety:80,
        prestige:25, gold:80, prestigeGain:10, pietyYield:1 }
    ]
  },
  catholic_monastic: {
    kind:'vocation', faiths:['catholic'], systems:['papacy'],
    professions:['monk'],
    ranks:[
      { id:'novice', name:'Novice', pietyYield:0.25 },
      { id:'professed', name:'Professed Brother', name_f:'Professed Sister',
        age:16, years:2, learning:4, piety:25,
        prestigeGain:3, pietyYield:0.5 },
      { id:'prior', name:'Prior', name_f:'Prioress', age:20, years:6,
        learning:7, piety:60, prestige:20, prestigeGain:8,
        pietyYield:1, station:1 },
      { id:'abbot', name:'Abbot', name_f:'Abbess', age:24, years:10,
        learning:9, piety:100, prestige:40, prestigeGain:15,
        pietyYield:1.5, station:2, tier:2, flag:'abbot' },
      { id:'bishop', name:'Bishop', age:30, years:14, learning:12,
        piety:160, prestige:80, prestigeGain:25, pietyYield:2.5,
        station:3, tier:3, flag:'bishop', maleOnly:true }
    ]
  },
  catholic_clerical: {
    kind:'vocation', faiths:['catholic'], systems:['papacy'],
    professions:['priest'],
    ranks:[
      { id:'clerk', name:'Clerk', pietyYield:0.25 },
      { id:'acolyte', name:'Acolyte', age:16, years:1, learning:3,
        piety:10, prestigeGain:2, pietyYield:0.5 },
      { id:'deacon', name:'Deacon', age:19, years:3, learning:5,
        piety:30, prestigeGain:4, pietyYield:0.75 },
      { id:'priest', name:'Priest', age:24, years:5, learning:7,
        piety:50, prestigeGain:7, pietyYield:1, station:1 },
      { id:'archpriest', name:'Archpriest', age:28, years:9,
        learning:9, piety:90, prestige:30, prestigeGain:12,
        pietyYield:1.5, station:2 },
      { id:'bishop', name:'Bishop', age:30, years:14, learning:12,
        piety:160, prestige:80, prestigeGain:25, pietyYield:2.5,
        station:3, tier:3, flag:'bishop' }
    ]
  },
  muslim_lay: {
    kind:'lay', faiths:['muslim'],
    ranks:[
      { id:'believer', name:'Believer', pietyYield:0 },
      { id:'almsgiver', name:'Almsgiver', age:16, piety:10, gold:5,
        prestigeGain:2, pietyYield:0.25 },
      { id:'hajji', name:'Hajji', name_f:'Hajja', age:18, piety:35,
        gold:35, prestigeGain:6, pietyYield:0.5 },
      { id:'waqf_patron', name:'Waqf Patron', age:18, piety:80,
        prestige:25, gold:100, prestigeGain:10, pietyYield:1 }
    ]
  },
  muslim_scholar: {
    kind:'vocation', faiths:['muslim'], professions:['monk'],
    ranks:[
      { id:'student', name:'Student of the Faith', pietyYield:0.25 },
      { id:'licensed_scholar', name:'Licensed Scholar', age:16, years:2,
        learning:5, piety:20, prestigeGain:4, pietyYield:0.5 },
      { id:'mudarris', name:'Mudarris', age:20, years:6, learning:8,
        piety:50, prestige:15, prestigeGain:8, pietyYield:1, station:1 },
      { id:'mufti', name:'Mufti', age:24, years:9, learning:10,
        piety:80, prestige:30, prestigeGain:12, pietyYield:1.5, station:2 },
      { id:'qadi', name:'Qadi', age:26, years:12, learning:11,
        piety:110, prestige:50, gold:25, prestigeGain:18, pietyYield:2,
        station:2, tier:2, flag:'qadi', maleOnly:true },
      { id:'chief_qadi', name:'Chief Qadi', age:30, years:16,
        learning:13, piety:170, prestige:90, gold:100,
        prestigeGain:28, pietyYield:3, station:3, tier:3,
        flag:'chief_qadi', maleOnly:true }
    ]
  },
  muslim_mosque: {
    kind:'vocation', faiths:['muslim'], professions:['priest'],
    ranks:[
      { id:'mosque_servant', name:'Mosque Servant', pietyYield:0.25 },
      { id:'muezzin', name:'Muezzin', age:16, years:1, learning:3,
        piety:15, prestigeGain:2, pietyYield:0.5 },
      { id:'imam', name:'Imam', age:20, years:4, learning:6,
        piety:40, prestigeGain:6, pietyYield:1, station:1 },
      { id:'khatib', name:'Khatib', age:24, years:8, learning:8,
        piety:75, prestige:25, prestigeGain:10, pietyYield:1.5, station:2 },
      { id:'chief_imam', name:'Chief Imam', age:28, years:12,
        learning:10, piety:120, prestige:50, gold:50,
        prestigeGain:18, pietyYield:2, station:2 }
    ]
  }
};

/* Flat prestige paid once at the new year for the player's current ranks.
   Religious standings overlap: only the highest religious amount applies. */
FBDATA.rankPrestigeYearly = {
  ruling: { 3:12, 4:24, 5:40, 6:60, 7:90 },
  guild: { member:2, master:5, officer:10, guildmaster:20 },
  religious: {
    almsgiver:1, pilgrim:2, church_patron:4, hajji:2, waqf_patron:4,
    professed:2, prior:6, abbot:12, bishop:24,
    acolyte:1, deacon:3, priest:6, archpriest:12,
    licensed_scholar:3, mudarris:6, mufti:12, qadi:18, chief_qadi:24,
    muezzin:2, imam:6, khatib:12, chief_imam:18,
    cardinal:40, pope:60
  }
};

/* role says what kind of work a career is: clergy, cloister, labor, craft,
   trading, arms, noble, learned or civic. Engine rules ask for the role, so
   a new career joins the behavior of its role. The first career declared
   with a role is that role's default career (labor for commoners, noble for
   gentle dependents). An optional roles array lists secondary roles. */
FBDATA.careers = {
  farmer: {
    role:'labor', name:'Farming', icon:'🌾', skill:'ste', apprenticeAge:10, apprenticeCost:0, requiresTech:'scratch_plough',
    wage:1.2, masterWage:2,
    ranks:{ apprentice:'Farm servant', journeyman:'Farmer', master:'Master farmer' },
    desc:'Fields, herds, orchards, and the patient arithmetic of the seasons.'
  },
  craftsman: {
    role:'craft', name:'Craft', icon:'🔨', skill:'ste', apprenticeAge:10, apprenticeCost:8, tierMin:1, requiresTech:'bloomery_iron',
    wage:1.8, masterWage:3, guild:true,
    ranks:{ apprentice:'Apprentice', journeyman:'Journeyman', master:'Master craftsman' },
    specializations:{
      smith:{
        name:'Smith', guildRankMin:'guildmaster',
        guildStandingMin:35, skills:{ ste:9 }, cost:20,
        fx:{ focusGold:1.5, enterprise:{ tags:['workshop'], bonus:0.15 } }
      },
      weaver:{
        name:'Weaver', requiresTech:'horizontal_loom', guildRankMin:'guildmaster',
        guildStandingMin:35, skills:{ ste:9 }, cost:20,
        fx:{ focusGold:1, enterprise:{ tags:['workshop'], bonus:0.18 } }
      },
      cooper:{
        name:'Cooper', requiresTech:'cooperage', guildRankMin:'guildmaster',
        guildStandingMin:35, skills:{ ste:9 }, cost:20,
        fx:{ focusGold:1, enterprise:{ tags:['workshop'], bonus:0.12 } }
      }
    },
    desc:'Learn a skilled trade, earn a mark, and one day keep a bench of your own.'
  },
  merchant: {
    role:'trading', name:'Trade', icon:'⚖', skill:'ste', apprenticeAge:12, apprenticeCost:10, tierMin:1, requiresTech:'weights_measures',
    wage:2, masterWage:3.5, guild:true,
    ranks:{ apprentice:'Merchant’s clerk', journeyman:'Peddler', master:'Merchant' },
    specializations:{
      broker:{
        name:'Broker', guildRankMin:'guildmaster',
        guildStandingMin:35, skills:{ ste:9 }, cost:20,
        fx:{ focusGold:1.5, enterprise:{ tags:['market'], bonus:0.18 } }
      },
      caravan_factor:{
        name:'Caravan Factor', requiresTech:'trade_houses', guildRankMin:'guildmaster',
        guildStandingMin:35, skills:{ ste:9 }, cost:20,
        fx:{ focusGold:2, enterprise:{ tags:['trade-house'], bonus:0.15 }, tradeVenture:0.04 }
      },
      maritime_factor:{
        name:'Maritime Factor', requiresTech:'coastal_piloting', guildRankMin:'guildmaster',
        guildStandingMin:35, skills:{ ste:9 }, cost:20,
        fx:{ focusGold:1, enterprise:{ tags:['trade-house'], bonus:0.12 }, tradeVenture:0.06 }
      }
    },
    desc:'Weights, ledgers, roads, and the trust that lets silver travel.'
  },
  civic_clerk: {
    role:'civic', name:'Civic Service', icon:'🏛', skill:'ste', apprenticeAge:16,
    eras:['late_antique'],
    apprenticeCost:0, tierMin:1, wage:1.5, masterWage:2.5,
    ranks:{ apprentice:'Council pupil', journeyman:'Civic clerk',
      master:'Senior civic clerk' },
    desc:'Petitions, local judgments, records, and service to a city council.'
  },
  administration: {
    role:'learned', name:'Administration', icon:'📜', skill:'ste', apprenticeAge:12, apprenticeCost:10,
    tierMin:1, requiresTech:'bureaucratic_offices', wage:2, masterWage:3.5,
    learned:true, literacyYears:2,
    ranks:{ apprentice:'Copyist', journeyman:'Clerk', master:'Learned administrator' },
    license:{
      id:'clerk', name:'Clerk’s examination', toRank:'journeyman', age:16,
      years:2, skills:{ lea:6, ste:5 }, cost:10
    },
    specializations:{
      notary:{
        name:'Notary', requiresTech:'notarial_contracts',
        years:8, skills:{ lea:10, ste:8 }, cost:30,
        fx:{ focusGold:1 }
      },
      bailiff:{
        name:'Bailiff', requiresTech:'professional_bailiffs',
        years:8, skills:{ lea:8, ste:10 }, cost:30,
        fx:{ focusStanding:2 }
      }
    },
    desc:'Charters, accounts, judgments, and the written machinery of rule.'
  },
  physician: {
    role:'learned', name:'Medicine', icon:'🌿', skill:'lea', apprenticeAge:12, apprenticeCost:8,
    tierMin:1, requiresTech:'herbals', wage:1.5, masterWage:2.5,
    learned:true, literacyYears:2,
    ranks:{ apprentice:'Healer’s pupil', journeyman:'Practitioner', master:'Medical master' },
    license:{
      id:'practitioner', name:'Practitioner’s examination', toRank:'journeyman', age:16,
      years:3, skills:{ lea:7 }, cost:15
    },
    specializations:{
      physician:{
        name:'Physician', requiresTech:'physicians',
        years:8, skills:{ lea:11 }, cost:35,
        fx:{ mortality:0.006 }
      },
      apothecary:{
        name:'Apothecary', requiresTech:'pharmacology',
        years:8, skills:{ lea:9, ste:7 }, cost:30,
        fx:{ focusGold:2, mortality:0.003 }
      }
    },
    desc:'Diagnosis, remedies, regimen, and the uncertain care of the sick.'
  },
  scholar: {
    role:'learned', name:'Scholarship', icon:'📚', skill:'lea', apprenticeAge:10, apprenticeCost:5,
    tierMin:1, requiresTech:'manuscript_codex', wage:1, masterWage:1.75,
    learned:true, literacyYears:2,
    ranks:{ apprentice:'Student', journeyman:'Scholar', master:'Learned master' },
    license:{
      id:'scholar', name:'Scholarly disputation', toRank:'journeyman', age:16,
      years:2, skills:{ lea:7 }, cost:10
    },
    specializations:{
      author:{
        name:'Author', requiresTech:'scriptoria',
        years:8, skills:{ lea:10 }, cost:25,
        fx:{ focusGold:2, focusPrestige:1 }, authoredWork:true
      },
      astronomer:{
        name:'Astronomer', requiresTech:'astrolabe',
        years:8, skills:{ lea:11 }, cost:30,
        fx:{ focusResearch:1 }
      }
    },
    desc:'Books, disputation, observation, and works meant to outlive their author.'
  },
  soldier: {
    role:'arms', name:'Soldiering', icon:'🛡', skill:'mar', apprenticeAge:14, apprenticeCost:0, tierMin:1, requiresTech:'spear_shield_drill',
    wage:1.5, masterWage:2.5, maleOnly:true,
    ranks:{ apprentice:'Garrison page', journeyman:'Man-at-arms', master:'Veteran retainer' },
    desc:'Drill, guard duty, and paid service beneath another person’s banner.'
  },
  monk: {
    role:'cloister', name:'Letters & Faith', icon:'✒', skill:'lea', apprenticeAge:10, apprenticeCost:5, tierMin:1, requiresTech:'manuscript_codex',
    wage:0.5, masterWage:1, piety:1.5,
    ranks:{ apprentice:'Religious student', journeyman:'Scribe', master:'Learned scholar' },
    desc:'Letters, law, worship, and the learned work of a religious house.'
  },
  priest: {
    role:'clergy', name:'Clerical Service', icon:'🕯', skill:'lea', apprenticeAge:16, apprenticeCost:0,
    wage:0.5, masterWage:1, piety:2, maleOnly:true,
    religionGroups:['christian','muslim'],
    ranks:{ apprentice:'Clerical student', journeyman:'Clerical servant', master:'Senior cleric' },
    desc:'Public worship, teaching, judgment, and the care of souls.'
  },
  noble: {
    role:'noble', name:'Estate service', icon:'🏡', skill:'dip', apprenticeAge:12, apprenticeCost:5, tierMin:2,
    wage:1.5, masterWage:2.5,
    ranks:{ apprentice:'Household page', journeyman:'Estate servant', master:'Steward' },
    desc:'Learn the conduct, accounts, and obligations of a great household.'
  },
  colonus: {
    role:'labor', eras:['late_antique'], name:'Tenant farming', icon:'🌾', skill:'ste',
    apprenticeAge:10, apprenticeCost:0, wage:1.2, masterWage:2,
    ranks:{ apprentice:'Farm pupil', journeyman:'Colonus', master:'Experienced tenant' },
    desc:'Cultivate leased fields. Work does not change your legal freedom or tenure.'
  },
  curialis: {
    role:'civic', eras:['late_antique'], name:'Curial service', icon:'🏛', skill:'ste',
    apprenticeAge:16, apprenticeCost:0, tierMin:2, wage:2, masterWage:3,
    ranks:{ apprentice:'Curial pupil', journeyman:'Curialis', master:'Senior curialis' },
    desc:'Maintain civic accounts, petitions and the obligations of a city household.'
  },
  decurion: {
    role:'civic', eras:['late_antique'], name:'Decurional service', icon:'🏛', skill:'dip',
    apprenticeAge:16, apprenticeCost:0, tierMin:3, wage:2.5, masterWage:3.5,
    ranks:{ apprentice:'Council assistant', journeyman:'Decurion', master:'Senior decurion' },
    desc:'Serve the local council. Judicial power still needs a separate effective appointment.'
  }
};

/* Records work uses exact professions, not the whole civic or learned role.
   Selection still requires an adult with a chosen, qualified working career. */
FBDATA.actionPolicies.keep_records = {
  professions:['administration','curialis']
};

/* Personal positions and household offices sit beside a character's career
   and the player's station. Earned positions come from events; retainer
   offices are filled by paid named characters in the household network. */
FBDATA.positions = {
  service_helper:{ name:'Estate Assistant', icon:'🌾', kind:'service', desc:'Helps with harvest work, stores and the everyday needs of an estate.' },
  service_storekeeper:{ name:'Household Storekeeper', icon:'🗝', kind:'service', desc:'Accounts for deliveries and keeps provisions safe from waste.' },
  service_reeve:{ name:'Estate Overseer', icon:'🌾', kind:'service', desc:'Organizes estate work and answers for its results. Manorial households call this officer a reeve.' },
  service_tally:{ name:'Tally Assistant', icon:'📜', kind:'service', desc:'Counts deliveries, checks tallies and learns letters alongside the household officer.' },
  service_clerk:{ name:'Household Clerk', icon:'📜', kind:'service', desc:'Keeps written household accounts and prepares records for the patron.' },
  service_carrier:{ name:'Household Carrier', icon:'📦', kind:'service', desc:'Carries goods and messages between the household and its local suppliers.' },
  service_buyer:{ name:'Household Purchasing Agent', icon:'📒', kind:'service', desc:'Buys provisions and checks the quality and price of deliveries.' },
  service_watch:{ name:'Household Watch', icon:'🛡', kind:'service', desc:'Watches the stores, gates and local deliveries under the household officer.' },
  service_guard:{ name:'Household Guardsman', icon:'🛡', kind:'service', desc:'Protects household goods and escorts its local deliveries.' },
  service_sergeant:{ name:'Household Sergeant', icon:'⚔', kind:'service', desc:'Trains and supervises the household guard.' },
  councilman: {
    name:'Town Councilman', icon:'⚖', kind:'earned',
    desc:'A place on the town bench brings commissions, introductions, and a voice in local affairs.',
    fx:{ gold:0.5, enterprise:0.05 }
  },
  sergeant: {
    name:'Sergeant', icon:'🛡', kind:'earned',
    desc:'Drill pay and authority over a small professional core continue while the post is held.',
    fx:{ gold:0.5, retinue:10 }
  },
  steward: {
    name:'Household Steward', icon:'🗝', kind:'retainer', profession:'noble',
    minTier:2, pay:2, quality:2,
    desc:'Keeps accounts, directs servants, and makes the household’s work run more cleanly.',
    fx:{ gold:1, enterprise:0.05 }
  },
  factor: {
    name:'Household Factor', icon:'📒', kind:'retainer', profession:'merchant',
    minTier:1, pay:2, quality:2,
    desc:'Carries the household’s credit and bargains through market and guild connections.',
    fx:{ enterprise:0.08 }
  },
  captain: {
    name:'Household Captain', icon:'⚔', kind:'retainer', profession:'soldier',
    minTier:2, pay:2.5, quality:3, maleOnly:true,
    desc:'Commands sworn armsmen and adds a hard professional edge to the household host.',
    fx:{ retinue:20 }
  },
  tutor: {
    name:'Household Tutor', icon:'📚', kind:'retainer', profession:'monk',
    minTier:1, pay:3, quality:3,
    desc:'A resident learned servant who may be assigned to a child’s lessons without a second fee.',
    fx:{}
  }
};

/* Personal appointments in a patron's household. These reuse position names,
   but never grant the employer-facing retainer bonuses to the employee.
   traitFit is role suitability beyond ordinary skill effects: its sum is
   capped at +/-2 and applied only to appointment skill checks. */
FBDATA.householdServiceRoles = {
  helper:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Help on the lord’s estate', position:'service_helper', path:'estate', wage:2.5, value:0.5, training:['ste','dip'], skills:{} },
  storekeeper:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Tend the household stores', position:'service_storekeeper', path:'estate', previous:'helper', days:90, standing:10, wage:3, value:1, training:['ste','dip'], skills:{ste:4},
    traitFit:{honest:1,temperate:1,greedy:-1,deceitful:-1,drunkard:-1} },
  reeve:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Oversee estate work', namesByTenure:{latin_manorial:'Reeve'}, position:'service_reeve', path:'estate', previous:'storekeeper', days:360, standing:25, wage:4, value:1.5, training:['ste','dip'], skills:{ste:7,dip:4},
    traitFit:{honest:1,patient:1,rent_shrewd:1,cruel:-1,deceitful:-1,wrathful:-1} },
  steward:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Manage the lord’s household', position:'steward', path:'estate', previous:'reeve', days:720, standing:40, wage:5, value:2, training:['ste','dip'], skills:{ste:10,lea:6}, lettered:true,
    traitFit:{honest:1,patient:1,rent_shrewd:1,deceitful:-1,greedy:-1,drunkard:-1} },
  tally:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Assist with household tallies', teachesTrait:{id:'literate',days:720}, position:'service_tally', path:'letters', wage:2.5, value:0.5, training:['lea','ste'], skills:{lea:4},
    traitFit:{patient:1,honest:1,wrathful:-1,deceitful:-1} },
  clerk:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Keep household accounts', teachesTrait:{id:'literate',days:720}, position:'service_clerk', path:'letters', previous:'tally', days:180, standing:15, wage:3.5, value:1, training:['lea','ste'], skills:{lea:6,ste:4}, lettered:true,
    traitFit:{patient:1,honest:1,rent_shrewd:1,deceitful:-1,drunkard:-1} },
  tutor:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Teach the household’s children', teachesTrait:{id:'literate',days:720}, pupilTraining:{skill:'lea',chance:.5}, position:'tutor', path:'letters', previous:'clerk', days:720, standing:40, wage:5, value:1.5, training:['lea','dip'], skills:{lea:10,dip:6}, lettered:true,
    traitFit:{kind:1,patient:1,hearth_steady:1,cruel:-2,wrathful:-1} },
  carrier:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Carry household deliveries', position:'service_carrier', path:'trade', wage:2.5, value:0.5, training:['ste','dip'], skills:{} },
  buyer:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Buy household provisions', position:'service_buyer', path:'trade', previous:'carrier', days:180, standing:15, wage:3.5, value:1, training:['ste','dip'], skills:{ste:4,dip:4},
    traitFit:{honest:1,patient:1,roadwise:1,greedy:-1,deceitful:-1} },
  factor:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Manage household purchasing', position:'factor', path:'trade', previous:'buyer', days:720, standing:40, wage:5, value:2, training:['ste','dip'], skills:{ste:9,dip:7}, lettered:true,
    traitFit:{honest:1,patient:1,roadwise:1,greedy:-1,deceitful:-1} },
  watch:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Keep the household watch', position:'service_watch', path:'arms', wage:2.5, value:0.5, training:['mar','dip'], skills:{mar:4}, maleOnly:true,
    traitFit:{brave:1,veteran:1,muster_bred:1,craven:-1,drunkard:-1} },
  guard:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Stand household guard', position:'service_guard', path:'arms', previous:'watch', days:180, standing:15, wage:3.5, value:1, training:['mar','dip'], skills:{mar:6}, maleOnly:true,
    traitFit:{brave:1,veteran:1,muster_bred:1,craven:-1,drunkard:-1} },
  sergeant:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Drill the household guard', position:'service_sergeant', path:'arms', previous:'guard', days:360, standing:25, wage:4, value:1.5, training:['mar','dip'], skills:{mar:9,dip:4}, maleOnly:true,
    traitFit:{brave:1,veteran:1,patient:1,craven:-1,wrathful:-1,drunkard:-1} },
  captain:{ coversDuties:['week_work','household_service','herd_service','woodland_service','boat_service','customary_labor','irrigation_labor'], focusLabel:'Drill the household guard', position:'captain', path:'arms', previous:'sergeant', days:1080, standing:45, wage:5, value:2, training:['mar','dip'], skills:{mar:12,dip:6}, maleOnly:true,
    traitFit:{brave:1,veteran:1,patient:1,muster_bred:1,craven:-1,wrathful:-1,drunkard:-1} }
};

/* A town councillor may carry one local ordinance at a time. These are
   separate from the royal Council: the saved seat names one county and the
   motion definition supplies only the successful, time-bounded effect. */
FBDATA.localCouncilMotions = {
  london_guild_exclusive: {
    name:'London craft guild exclusive right', icon:'📜', fx:{},
    desc:'Optional reconstructed royal terms: one year of exclusive workshop operation for craft-guild members, with a 30-day transition. The existing guild representative pays {money:18} from personal funds to the granting realm. Named existing workshops may be exempted. This is a broad game abstraction of paid English guild privileges, not an attested 1204 workshop ordinance.'
  },
  london_guild_license: {
    name:'London craft guild membership or license', icon:'📜', fx:{},
    desc:'An optional alternative: craft-guild members operate freely; non-members pay {money:3} per 90 days for one year. Existing workshops receive 30 days to comply. The guild representative pays {money:12} to the granting realm. Named existing workshops may be exempted. The license alternative and amounts are simulation choices.'
  },
  constantinople_workshop_permission: {
    name:'Constantinople workshop permissions', icon:'⚖', fx:{},
    desc:'An optional reconstruction informed by Byzantine trade regulation: workshops pay {money:3} for 60 days of operation; craft-guild members are exempt. Existing workshops have a 30-day transition. A court may suspend unauthorized operation for 30 days. The local council represents civic review, not a historical eparch appointment; the fee and term are simulation choices.'
  },
  fair_measures: {
    name:'Fair Measures', icon:'⚖',
    desc:'Enforced weights and measures increase enterprise income by 10%.',
    fx:{ enterprise:0.10 }
  },
  civic_works: {
    name:'Civic Works', icon:'🧱',
    desc:'Maintained streets, bridges, and stalls bring 1 gold each season.',
    fx:{ gold:1 }
  },
  watch_and_ward: {
    name:'Watch and Ward', icon:'🛡',
    desc:'An organized town watch adds 30 men to the household retinue.',
    fx:{ retinue:30 }
  },
  london_market_levy: {
    name:'London market levy hearing', icon:'⚖', fx:{},
    desc:'Review a levy of {money:3} per 90 days on London market stalls, exempting resident households. Town trading and civic interests or the controlling court’s Estates must consent. This is a bounded reconstruction, not a historical fee schedule.'
  },
  london_market_restriction: {
    name:'London market restriction hearing', icon:'⚖', fx:{},
    desc:'Review a 180-day restriction on London market stalls, with a 30-day transition and no exemptions. Traders lose operating access. Town interests or the controlling court’s Estates decide; property remains with its owners.'
  },
  london_stall_license: {
    name:'London stall permissions', icon:'⚖', fx:{},
    desc:'An optional reconstruction of chartered trading privileges: market stalls pay {money:2} for 90 days of operation, with 30 days to arrange existing businesses. Households resident in London are exempt. Residence represents civic privilege at game scale; this is not a historical fee schedule.'
  }
};

/* Service and tenure are deliberately independent. Tax is a true share of
   balance.taxPerDev; levy is a share of balance.levyPerDev. Missing records
   on legacy vassals resolve to customary_service + hereditary in the engine. */
FBDATA.feudalServiceCharters = {
  customary_service: {
    systems:['feudal_service'],
    name:'Customary Service', icon:'📜',
    desc:'A balanced settlement of ordinary rents and military service.',
    taxShare:0.20, levyShare:0.15, standingBonus:0,
    breakawayMultiplier:1, extraordinaryTaxExempt:false
  },
  scutage_compact: {
    systems:['feudal_service','scutage'],
    name:'Scutage Compact', icon:'💰',
    desc:'Cash replaces all ordinary military service.',
    requiresTech:'scutage',
    taxShare:0.30, levyShare:0, standingBonus:0,
    breakawayMultiplier:1, extraordinaryTaxExempt:false
  },
  host_duty: {
    systems:['feudal_service'],
    name:'Host Duty', icon:'⚔',
    desc:'Maximum military service brings greater yearly breakaway pressure.',
    taxShare:0.05, levyShare:0.30, standingBonus:0,
    breakawayMultiplier:1.25, extraordinaryTaxExempt:false
  },
  charter_of_liberties: {
    systems:['feudal_service'],
    name:'Charter of Liberties', icon:'🕊',
    desc:'Lower dues and legal exemptions buy lasting political security.',
    requiresTech:['customary_law','authenticated_seals'],
    taxShare:0.10, levyShare:0.05, standingBonus:15,
    breakawayMultiplier:0.5, extraordinaryTaxExempt:true
  }
};

/* Childhood instruction. A child's education focus names the subject; one of
   these arrangements names the school and its seasonal fee. Personal masters
   remain actual characters, so their skill and traits matter. */
FBDATA.schooling = {
  charity: {
    name:{
      default:'Parish or charity school',
      muslim:'Maktab or charity school',
      jewish:'Synagogue or charity school'
    },
    icon:'🕯', cost:0.25, chance:0.35, requiresTech:'manuscript_codex',
    desc:'Basic lessons kept within reach of a poor household.'
  },
  merchant: {
    name:'Town merchant’s school', icon:'⚖', cost:1.25, chance:0.6, devMin:2, requiresTech:'arithmetic',
    focuses:['dip','ste','int','lea'],
    desc:'Paid lessons in letters, figures, persuasion, and practical affairs.'
  },
  noble_academy: {
    name:'Noble Academy', icon:'🏛', cost:4, chance:0.75, tierMin:2,
    requiresTech:'scholarly_networks',
    focuses:['dip','mar','ste','int','lea'],
    annualMortality:0.02,
    annualEvents:[
      'academy_patron_notice', 'academy_purse',
      'academy_disputation', 'academy_houses_compete'
    ],
    desc:'A costly education among noble houses, rich in opportunity and harsh in its demands.'
  },
  master: {
    name:'Personal learned master', icon:'🎓', cost:3, requiresTech:'scholarly_networks',
    desc:'A private teacher whose own skill sets the pace of study.'
  }
};

FBDATA.enterprises = {
  field_strip: {
    name:'Leased Field', icon:'🌾', cost:20, profession:'farmer', yield:1.5, requiresTech:'scratch_plough',
    terrains:['farmland','steppe'],
    laborPay:1,
    upgrades:[
      { name:'Joined Fields', cost:80, staff:2, requiresTech:'heavy_plough',
        desc:'Supports 2% more county population while fully staffed.',
        fx:{ populationCapacity:0.02 } },
      { name:'Open-Field Farm', cost:240, staff:3, requiresTech:'three_field', dev:1,
        desc:'Supports another 4% county population and 25 additional levy while fully staffed; first full operation adds 1 county development.',
        fx:{ populationCapacity:0.04, levy:25 } }
    ],
    desc:'Another strip under the plough. It pays only while someone works it.'
  },
  orchard_business: {
    name:'Orchard', icon:'🌳', cost:30, profession:'farmer', yield:2,
    terrains:['farmland','forest','hills'],
    laborPay:1,
    upgrades:[
      { name:'Grafted Orchard', cost:120, staff:2, requiresTech:'improved_husbandry',
        desc:'Supports 2% more county population and provides 3% famine protection while fully staffed.',
        fx:{ populationCapacity:0.02, famineProtection:0.03 } },
      { name:'Orchard Estate', cost:360, staff:3, requiresTech:'annual_fairs', dev:1,
        desc:'Supports another 4% county population and adds 1 migration attraction while fully staffed; first full operation adds 1 county development.',
        fx:{ populationCapacity:0.04, migrationAttraction:1 } }
    ],
    desc:'Fruit trees planted for sale as well as the household table. A household press pays more when it works this harvest.'
  },
  press_business: {
    name:{ default:'Press House', muslim:'Oil Press' }, icon:'🏺', cost:60,
    profession:'farmer', yield:3, devMin:2, requiresTech:'olive_press',
    chainFrom:'orchard_business',
    laborPay:1.25,
    upgrades:[
      { name:'Beam Press Yard', cost:180, staff:2, requiresTech:'improved_furnaces',
        desc:'Provides 3% famine protection and 2% population-crisis protection while fully staffed.',
        fx:{ famineProtection:0.03, populationCrisisProtection:0.02 } },
      { name:'Powered Press Works', cost:540, staff:3, requiresTech:'powered_mills', dev:1,
        desc:'Adds 1 migration attraction and another 3% population-crisis protection while fully staffed; first full operation adds 1 county development.',
        fx:{ migrationAttraction:1, populationCrisisProtection:0.03 } }
    ],
    desc:'Lever-press work for the neighbors’ harvests needs no trees of your own; a producing household orchard in the same county fattens the take.'
  },
  workshop_business: {
    name:'Workshop', icon:'⚒', cost:80, profession:'craftsman', yield:4, devMin:2,
    guildRank:'member', requiresTech:'horizontal_loom', tags:['workshop'],
    laborPay:1.5,
    upgrades:[
      { name:'Guild Workshop', cost:240, staff:2, requiresTech:'improved_furnaces',
        desc:'Supports 10 additional men-at-arms while fully staffed.',
        fx:{ retinue:10 } },
      { name:'Manufacturing Yard', cost:720, staff:4, requiresTech:'powered_mills', dev:1,
        desc:'Supports another 25 men-at-arms while fully staffed; first full operation adds 1 county development.',
        fx:{ retinue:25 } }
    ],
    desc:'A public bench and your mark above the door. A guild member must staff it.'
  },
  market_stall_business: {
    name:'Market Stall', icon:'⛺', cost:60, profession:'merchant', yield:3.5, devMin:2, requiresTech:'urban_markets', tags:['market'],
    laborPay:1.5,
    upgrades:[
      { name:'Permanent Shopfront', cost:180, staff:2, requiresTech:'annual_fairs',
        desc:'Adds 1 county migration attraction and 0.25 prestige each season while fully staffed.',
        fx:{ migrationAttraction:1, prestige:0.25 } },
      { name:'Merchant Hall', cost:540, staff:3, requiresTech:'bills_of_exchange', dev:1,
        desc:'Adds another 2 migration attraction and 0.5 prestige each season while fully staffed; first full operation adds 1 county development.',
        fx:{ migrationAttraction:2, prestige:0.5 } }
    ],
    desc:'A fixed place in the market, profitable while a practiced seller tends it.'
  },
  trade_house_business: {
    name:'Trading House', icon:'🏛', cost:150, profession:'merchant', yield:6, devMin:5,
    guildRank:'member', requiresTech:'trade_houses', tags:['trade-house'],
    laborPay:2,
    upgrades:[
      { name:'Regional Agency', cost:450, staff:2, requiresTech:'letters_of_credit',
        desc:'Adds room for 1 household retainer and 0.5 prestige each season while fully staffed.',
        fx:{ retainers:1, prestige:0.5 } },
      { name:'Great Counting House', cost:1350, staff:4, requiresTech:'double_entry_bookkeeping', dev:1,
        desc:'Adds room for another 2 retainers, 2 county migration attraction, and 1 prestige each season while fully staffed; first full operation adds 1 county development.',
        fx:{ retainers:2, migrationAttraction:2, prestige:1 } }
    ],
    desc:'Stores, ledgers, and agents gathered beneath one family name.'
  },
  fishing_boat_business: {
    name:'Fishing Boat', icon:'🛶', cost:40, profession:'farmer', yield:2.5, coastal:true, requiresTech:'knarrs',
    laborPay:1.25,
    upgrades:[
      { name:'Decked Fishing Boat', cost:140, staff:2, requiresTech:'sternpost_rudder',
        desc:'Supports 2% more county population and 15 additional levy while fully staffed.',
        fx:{ populationCapacity:0.02, levy:15 } },
      { name:'Fishing Flotilla', cost:420, staff:3, requiresTech:'dry_docks', dev:1,
        desc:'Supports another 4% county population and 25 levy while fully staffed; first full operation adds 1 county development.',
        fx:{ populationCapacity:0.04, levy:25 } }
    ],
    desc:'A working boat whose catch is sold beyond the household.'
  }
};

/* Maintained living standards for households at every rank. Costs on a
   level are paid when advancing from the previous level; upkeep is the full
   seasonal cost of the current level, not a sum of earlier levels. */
FBDATA.householdStandards = {
  board: {
    name:'Board', icon:'🍲', kind:'general',
    desc:'Food kept above bare subsistence: fuller stores, broader fare, and rarer seasonings.',
    levels:[
      {
        name:'Full Larder', cost:10, upkeep:0.5, tierMin:0, requiresTech:'warehouses',
        desc:'Reduces yearly household mortality by 0.1 percentage points.',
        fx:{ mortality:0.001 }
      },
      {
        name:'Varied Board', cost:40, upkeep:1.5, tierMin:1, requiresTech:'improved_husbandry',
        desc:'Reduces yearly household mortality by 0.2 percentage points.',
        fx:{ mortality:0.002 }
      },
      {
        name:'Spiced and Imported Table', cost:120, upkeep:4, tierMin:2, requiresTech:'trade_houses',
        desc:'Reduces yearly household mortality by 0.3 percentage points.',
        fx:{ mortality:0.003 }
      },
      {
        name:'Great Hall Table', cost:600, upkeep:14, tierMin:3, requiresTech:'three_field', grandfatherTech:true,
        desc:'Reduces yearly household mortality by 0.4 percentage points.',
        fx:{ mortality:0.004 }
      },
      {
        name:'Royal Kitchens and Provisioners', cost:4500, upkeep:70, tierMin:6, requiresTech:'annual_fairs', grandfatherTech:true,
        desc:'Reduces yearly household mortality by 0.6 percentage points.',
        fx:{ mortality:0.006 }
      }
    ]
  },
  wares: {
    name:'Household wares', icon:'🧺', kind:'general',
    desc:'Bedding, vessels, linens, and furnishings maintained for a more capable home.',
    levels:[
      {
        name:'Good Bedding and Vessels', cost:15, upkeep:0.25, tierMin:0, requiresTech:'wheel_thrown_pottery',
        desc:'Adds 1 percentage point to yearly education chances.',
        fx:{ education:0.01 }
      },
      {
        name:'Chests, Linens and Copperware', cost:50, upkeep:1, tierMin:1, requiresTech:'cooperage',
        desc:'Adds 2.5 percentage points to yearly education chances.',
        fx:{ education:0.025 }
      },
      {
        name:'Painted Furniture and Fine Hangings', cost:150, upkeep:3, tierMin:2, requiresTech:'glazed_pottery',
        desc:'Adds 4 percentage points to yearly education chances.',
        fx:{ education:0.04 }
      },
      {
        name:'Furnished Household Library', cost:750, upkeep:12, tierMin:3, requiresTech:'scriptoria', grandfatherTech:true,
        desc:'Adds 5.5 percentage points to yearly education chances and 0.25 national research each season.',
        fx:{ education:0.055, research:0.25 }
      },
      {
        name:'Royal Library and Collections', cost:6000, upkeep:60, tierMin:6, requiresTech:'universities', grandfatherTech:true,
        desc:'Adds 7.5 percentage points to yearly education chances and 0.5 national research each season.',
        fx:{ education:0.075, research:0.5 }
      }
    ]
  },
  quarters: {
    name:'Quarters', icon:'🏠', kind:'general',
    desc:'Sounder, roomier buildings that shelter the family and make space for service.',
    levels:[
      {
        name:'Sound Roof and Raised Bed', cost:20, upkeep:0.5, tierMin:0, requiresTech:'lime_mortar',
        desc:'Reduces yearly household mortality by 0.05 percentage points.',
        fx:{ mortality:0.0005, retainers:0 }
      },
      {
        name:'Chambered House', cost:75, upkeep:1.5, tierMin:1, requiresTech:'stone_bridgebuilding',
        desc:'Reduces yearly household mortality by 0.1 percentage points and adds room for one retainer.',
        fx:{ mortality:0.001, retainers:1 }
      },
      {
        name:'Hall, Chambers and Outbuildings', cost:250, upkeep:5, tierMin:2, requiresTech:'stone_castles',
        desc:'Reduces yearly household mortality by 0.2 percentage points and adds room for two retainers.',
        fx:{ mortality:0.002, retainers:2 }
      },
      {
        name:'Baronial Household Range', cost:1000, upkeep:18, tierMin:3, requiresTech:'census_records', grandfatherTech:true,
        desc:'Reduces yearly household mortality by 0.3 percentage points and adds room for three retainers.',
        fx:{ mortality:0.003, retainers:3 }
      },
      {
        name:'Royal Palace Household', cost:8000, upkeep:90, tierMin:6, requiresTech:'royal_chancery', grandfatherTech:true,
        desc:'Reduces yearly household mortality by 0.4 percentage points and adds room for five retainers.',
        fx:{ mortality:0.004, retainers:5 }
      }
    ]
  },
  luxuries: {
    name:'Luxuries', icon:'✨', kind:'general',
    desc:'Visible comfort and display that turn household prosperity into social standing.',
    levels:[
      {
        name:'Sunday Woollens', cost:20, upkeep:0.5, tierMin:0, requiresTech:'warp_weighted_loom',
        desc:'Adds 0.25 prestige each season.',
        fx:{ prestige:0.25 }
      },
      {
        name:'Dyed Cloth and Fur', cost:80, upkeep:2, tierMin:1, requiresTech:'horizontal_loom',
        desc:'Adds 0.75 prestige each season.',
        fx:{ prestige:0.75 }
      },
      {
        name:'Imported Cloth and Silver Plate', cost:250, upkeep:6, tierMin:2, requiresTech:'annual_fairs',
        desc:'Adds 1.5 prestige each season.',
        fx:{ prestige:1.5 }
      },
      {
        name:'Noble Plate and State Hangings', cost:1200, upkeep:22, tierMin:3, requiresTech:'bills_of_exchange', grandfatherTech:true,
        desc:'Adds 2.5 prestige each season.',
        fx:{ prestige:2.5 }
      },
      {
        name:'Crown Jewels and Royal Display', cost:9000, upkeep:100, tierMin:6, requiresTech:'double_entry_bookkeeping', grandfatherTech:true,
        desc:'Adds 5 prestige each season.',
        fx:{ prestige:5 }
      }
    ]
  },
  transport: {
    name:'Transport', icon:'🐴', kind:'general',
    desc:'Maintained beasts and vehicles for journeys, distinct from permanent productive livestock.',
    levels:[
      {
        name:'Pack Ass', cost:25, upkeep:0.25, tierMin:1, requiresTech:'pack_saddles',
        desc:'Journey costs are multiplied by 0.85; each county leg takes 3 days.',
        fx:{ travelCost:0.85, travelLegDays:3 }
      },
      {
        name:'Mule and Cart', cost:90, upkeep:1, tierMin:1, requiresTech:'wheeled_carts',
        desc:'Journey costs are multiplied by 0.75; each county leg takes 2 days.',
        fx:{ travelCost:0.75, travelLegDays:2 }
      },
      {
        name:'Riding Horses and Covered Wagon', cost:300, upkeep:4, tierMin:2, requiresTech:'horse_collar',
        desc:'Journey costs are multiplied by 0.60; each county leg takes 1 day.',
        fx:{ travelCost:0.60, travelLegDays:1 }
      },
      {
        name:'Household Stable and Remounts', cost:1400, upkeep:20, tierMin:3, requiresTech:'road_surveys', grandfatherTech:true,
        desc:'Journey costs are multiplied by 0.50; each county leg takes 1 day.',
        fx:{ travelCost:0.50, travelLegDays:1 }
      },
      {
        name:'Royal Mews and Relay Posts', cost:10000, upkeep:110, tierMin:6, requiresTech:'paved_causeways', grandfatherTech:true,
        desc:'Journey costs are multiplied by 0.40; each county leg takes 1 day.',
        fx:{ travelCost:0.40, travelLegDays:1 }
      }
    ]
  },
  household_guard: {
    name:'Household guard', icon:'⚔', kind:'ruler', titleFloor:false,
    desc:'A paid establishment of guards, armorers, and drillmasters maintained around a landed ruler.',
    levels:[
      {
        name:'Sworn Hall Guard', cost:700, upkeep:16, tierMin:3, requiresTech:'mail_hauberks', grandfatherTech:true,
        desc:'Adds 40 levy, 25 men-at-arms, and 2% field-battle power.',
        fx:{ levy:40, retinue:25, battle:0.02 }
      },
      {
        name:'Drilled Household Guard', cost:2800, upkeep:55, tierMin:5, requiresTech:'martial_drill', grandfatherTech:true,
        desc:'Adds 100 levy, 75 men-at-arms, and 4% field-battle power.',
        fx:{ levy:100, retinue:75, battle:0.04 }
      },
      {
        name:'Royal Guard Establishment', cost:11000, upkeep:160, tierMin:7, requiresTech:'professional_retinues', grandfatherTech:true,
        desc:'Adds 200 levy, 160 men-at-arms, and 7% field-battle power.',
        fx:{ levy:200, retinue:160, battle:0.07 }
      }
    ]
  },
  scholarly_household: {
    name:'Scholarly household', icon:'📚', kind:'ruler', titleFloor:false,
    desc:'Resident clerks, translators, and scholars who turn a ruler’s household into a center of learning.',
    levels:[
      {
        name:'Household Scriptorium', cost:800, upkeep:18, tierMin:3, requiresTech:'scriptoria', grandfatherTech:true,
        desc:'Adds 0.75 national research each season.',
        fx:{ research:0.75 }
      },
      {
        name:'College of Household Scholars', cost:3200, upkeep:60, tierMin:5, requiresTech:'scholarly_networks', grandfatherTech:true,
        desc:'Adds 1.75 national research each season.',
        fx:{ research:1.75 }
      },
      {
        name:'Royal Academy', cost:12000, upkeep:170, tierMin:7, requiresTech:'universities', grandfatherTech:true,
        desc:'Adds 3 national research each season.',
        fx:{ research:3 }
      }
    ]
  },
  chancery_household: {
    name:'Household chancery', icon:'📜', kind:'ruler', titleFloor:false,
    desc:'A permanent staff of seal keepers, surveyors, and record clerks for governing a wider domain.',
    levels:[
      {
        name:'Seal and Record Office', cost:900, upkeep:20, tierMin:3, requiresTech:'census_records', grandfatherTech:true,
        desc:'Adds 1 to domain capacity.',
        fx:{ domain:1 }
      },
      {
        name:'Territorial Chancery', cost:3600, upkeep:70, tierMin:5, requiresTech:'bureaucratic_offices', grandfatherTech:true,
        desc:'Adds 2 to domain capacity.',
        fx:{ domain:2 }
      },
      {
        name:'Royal Chancery Household', cost:14000, upkeep:190, tierMin:7, requiresTech:'royal_chancery', grandfatherTech:true,
        desc:'Adds 3 to domain capacity.',
        fx:{ domain:3 }
      }
    ]
  },
  outfit_farmer: {
    name:'Farming outfit', icon:'🌾', kind:'work', profession:'farmer',
    desc:'Maintained husbandry equipment that improves paid farming and family enterprises, but is not saleable property.',
    levels:[
      { name:'Iron-Edged Husbandry Tools', cost:25, upkeep:0.5, tierMin:0, requiresTech:'iron_sickles',
        desc:'Raises farming output by 5%.', fx:{ work:0.05 } },
      { name:'Ox Tackle and Mouldboard Plough', cost:100, upkeep:1.5, tierMin:1, requiresTech:'heavy_plough',
        desc:'Raises farming output by 10%.', fx:{ work:0.10 } },
      { name:'Full Plough Team and Harvest Gear', cost:300, upkeep:4, tierMin:2, requiresTech:'improved_husbandry',
        desc:'Raises farming output by 15%.', fx:{ work:0.15 } }
    ]
  },
  outfit_craftsman: {
    name:'Craft outfit', icon:'🔨', kind:'work', profession:'craftsman',
    desc:'Maintained trade tools that improve paid craft work and workshops, but are not saleable property.',
    levels:[
      { name:'Journeyman’s Tool Chest', cost:25, upkeep:0.5, tierMin:0, requiresTech:'bloomery_iron',
        desc:'Raises craft output by 5%.', fx:{ work:0.05 } },
      { name:'Tempered Guild Tools', cost:100, upkeep:1.5, tierMin:1, requiresTech:'improved_furnaces',
        desc:'Raises craft output by 10%.', fx:{ work:0.10 } },
      { name:'Master’s Instruments and Patterns', cost:300, upkeep:4, tierMin:2, requiresTech:'powered_mills',
        desc:'Raises craft output by 15%.', fx:{ work:0.15 } }
    ]
  },
  outfit_merchant: {
    name:'Merchant outfit', icon:'⚖', kind:'work', profession:'merchant',
    desc:'Maintained commercial equipment that improves paid trade and merchant enterprises, but is not saleable property.',
    levels:[
      { name:'Sealed Weights and Locking Chest', cost:25, upkeep:0.5, tierMin:0, requiresTech:'weights_measures',
        desc:'Raises merchant output by 5%.', fx:{ work:0.05 } },
      { name:'Fine Scales and Merchant’s Ledgers', cost:100, upkeep:1.5, tierMin:1, requiresTech:'commercial_arithmetic',
        desc:'Raises merchant output by 10%.', fx:{ work:0.10 } },
      { name:'Coffers, Bills and Caravan Tackle', cost:300, upkeep:4, tierMin:2, requiresTech:'letters_of_credit',
        desc:'Raises merchant output by 15%.', fx:{ work:0.15 } }
    ]
  },
  outfit_soldier: {
    name:'Soldier’s work outfit', icon:'🛡', kind:'work', profession:'soldier',
    desc:'Maintained service equipment that improves paid military work only; combat still depends on armory equipment and holdings.',
    levels:[
      { name:'Fitted Arms and Field Kit', cost:25, upkeep:0.5, tierMin:0, requiresTech:'iron_weaponry',
        desc:'Raises paid soldiering output by 5%.', fx:{ work:0.05 } },
      { name:'Campaign Harness and Remount', cost:100, upkeep:1.5, tierMin:1, requiresTech:'stirrups',
        desc:'Raises paid soldiering output by 10%.', fx:{ work:0.10 } },
      { name:'Retainer’s Full Harness', cost:300, upkeep:4, tierMin:2, requiresTech:'mail_hauberks',
        desc:'Raises paid soldiering output by 15%.', fx:{ work:0.15 } }
    ]
  },
  outfit_monk: {
    name:'Monastic work outfit', icon:'✒', kind:'work', profession:'monk',
    desc:'Maintained writing equipment that improves a monk’s paid and religious work, but is not saleable property.',
    levels:[
      { name:'Scribe’s Writing Chest', cost:25, upkeep:0.5, tierMin:0, requiresTech:'manuscript_codex',
        desc:'Raises monastic output by 5%.', fx:{ work:0.05 } },
      { name:'Illuminator’s Desk and Pigments', cost:100, upkeep:1.5, tierMin:1, requiresTech:'scriptoria',
        desc:'Raises monastic output by 10%.', fx:{ work:0.10 } },
      { name:'Working Library and Copyist’s Instruments', cost:300, upkeep:4, tierMin:2, requiresTech:'paper_scholarship',
        desc:'Raises monastic output by 15%.', fx:{ work:0.15 } }
    ]
  },
  outfit_priest: {
    name:'Clerical work outfit', icon:'🕯', kind:'work', profession:'priest',
    desc:'Maintained service furnishings that improve a priest’s paid and religious work, but are not saleable property.',
    levels:[
      { name:'Portable Service Chest', cost:25, upkeep:0.5, tierMin:0,
        desc:'Raises clerical output by 5%.', fx:{ work:0.05 } },
      { name:'Vestments, Vessels and Service Books', cost:100, upkeep:1.5, tierMin:1,
        desc:'Raises clerical output by 10%.', fx:{ work:0.10 } },
      { name:'Complete Liturgical Treasury', cost:300, upkeep:4, tierMin:2,
        desc:'Raises clerical output by 15%.', fx:{ work:0.15 } }
    ]
  },
  outfit_noble: {
    name:'Estate-service outfit', icon:'🏡', kind:'work', profession:'noble',
    desc:'Maintained estate records and instruments that improve paid household administration, but are not saleable property.',
    levels:[
      { name:'Steward’s Account Chest', cost:25, upkeep:0.5, tierMin:0,
        desc:'Raises estate-service output by 5%.', fx:{ work:0.05 } },
      { name:'Survey Rolls and Seal Press', cost:100, upkeep:1.5, tierMin:1,
        desc:'Raises estate-service output by 10%.', fx:{ work:0.10 } },
      { name:'Estate Office and Muniments Chest', cost:300, upkeep:4, tierMin:2,
        desc:'Raises estate-service output by 15%.', fx:{ work:0.15 } }
    ]
  }
};

/* Persistent serf tenure archetypes (tier 0 households).
   Core game data: deterministic selectors match the household's culture and
   faith, the people and ground of its home, how it was bound, and the year.
   alsoUnder opens terms by local custom under another dues system, whatever
   the ruler's government form. Dated terms start with the migrations of 375
   and stay open. Only the two estate versions that name counties list start
   dates, because county ids belong to those dates' maps. */
FBDATA.tenureArchetypes = {
  roman_estate: {
    id:'roman_estate', systems:['colonate'], alsoUnder:['colonate'], priority:600,
    name:'Roman estate tenancy', desc:'Registered cultivation of an estate in the old Roman lands. The household owes a crop share and accounts; it cannot freely leave the land.',
    nameKey:'tenure_archetype_roman_estate_name', summaryKey:'tenure_archetype_roman_estate_summary',
    workLabel:'Cultivate the estate fields',
    workDescription:'Cultivate the household’s leased fields and meet estate dues.',
    workLabelKey:'tenure_work_roman_estate_label', workDescriptionKey:'tenure_work_roman_estate_desc',
    /* Roman law bound tenants to their land from 332. The county's people carry
       the custom, under any later king. */
    selector:{ yearMin:332, anyOf:[
      { homeCultureAncestorsAny:['roman','greek','coptic'] },
      { homeCultureAncestorsAny:['syriac'], homeFaithAncestorsAny:['nicene','chalcedonian','miaphysite'] }
    ] },
    duties:[
      { id:'estate_crop_share', eventId:'colonus_crop_due', firstDue:{ season:'autumn', day:30, cycle:0 }, intervalTurns:360 },
      { id:'estate_accounts', eventId:'colonus_accounts_due', firstDue:{ season:'spring', day:30, cycle:0 }, intervalTurns:360 }
    ], rights:['estate_dwelling','estate_cultivation'], contextSlots:[], conditionalDuties:[]
  },
  roman_gaul: {
    id:'roman_gaul', systems:['colonate'], alsoUnder:['colonate'], priority:650,
    name:'Gallic Roman estate tenancy', desc:'A Gallic estate keeps its tenant register across changing courts. The possessor receives crop and account dues without granting the household ownership.',
    nameKey:'tenure_archetype_roman_gaul_name', summaryKey:'tenure_archetype_roman_gaul_summary',
    workLabel:'Cultivate the estate fields',
    workDescription:'Cultivate the household’s leased fields and meet estate dues.',
    workLabelKey:'tenure_work_roman_gaul_label', workDescriptionKey:'tenure_work_roman_gaul_desc',
    selector:{ bookmarksAny:['451','476','493','568','634'], homeCultureAncestorsAny:['roman'], provinceIdsAny:['laon', 'paris', 'reims', 'orleans', 'lyon', 'arles', 'toulouse', 'bordeaux'] },
    duties:[
      { id:'estate_crop_share', eventId:'colonus_crop_due', firstDue:{ season:'autumn', day:30, cycle:0 }, intervalTurns:360 },
      { id:'estate_accounts', eventId:'colonus_accounts_due', firstDue:{ season:'spring', day:30, cycle:0 }, intervalTurns:360 }
    ], rights:['estate_dwelling','estate_cultivation'], contextSlots:[], conditionalDuties:[]
  },
  roman_africa: {
    id:'roman_africa', systems:['colonate'], alsoUnder:['colonate'], priority:650,
    name:'African Roman estate tenancy', desc:'A Roman farming household cultivates an African estate under its possessor. Crop shares and rent accounts continue under the current court.',
    nameKey:'tenure_archetype_roman_africa_name', summaryKey:'tenure_archetype_roman_africa_summary',
    workLabel:'Cultivate the estate fields',
    workDescription:'Cultivate the household’s leased fields and meet estate dues.',
    workLabelKey:'tenure_work_roman_africa_label', workDescriptionKey:'tenure_work_roman_africa_desc',
    selector:{ bookmarksAny:['451','476','493','568','634'], homeCultureAncestorsAny:['roman'], provinceIdsAny:['tunis', 'kairouan', 'tripoli', 'sirte'] },
    duties:[
      { id:'estate_crop_share', eventId:'colonus_crop_due', firstDue:{ season:'autumn', day:30, cycle:0 }, intervalTurns:360 },
      { id:'estate_accounts', eventId:'colonus_accounts_due', firstDue:{ season:'spring', day:30, cycle:0 }, intervalTurns:360 }
    ], rights:['estate_dwelling','estate_cultivation'], contextSlots:[], conditionalDuties:[]
  },

  latin_manorial: {
    id: 'latin_manorial', systems:['manorial_tenure'], alsoUnder:['manorial_tenure'],
    priority: 300, placeNeeds:{ church:true },
    name: 'Manorial customary tenure',
    desc: 'A cottage and household strips held by custom in return for work and local dues.',
    nameKey: 'tenure_archetype_latin_manorial_name',
    summaryKey: 'tenure_archetype_latin_manorial_summary',
    workLabel: 'Work the fields',
    workDescription: 'Farm your family’s plots and work the lord’s fields.',
    workLabelKey: 'tenure_work_latin_manorial_label',
    workDescriptionKey: 'tenure_work_latin_manorial_desc',
    selector: {
      faithAncestor: 'catholic',
      traditionsAny: ['west_european', 'celtic', 'romance'],
      terrainAny: ['farmland', 'forest', 'hills', 'mountains'],
      settlementKindsAny: ['village', 'town']
    },
    duties: [
      { id: 'week_work', eventId: 'serf_weekwork_tally', firstDue: { season: 'spring', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'demesne_harvest', eventId: 'serf_boon_harvest', firstDue: { season: 'autumn', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'tithe_sheaf', eventId: 'serf_tithe_sheaf', firstDue: { season: 'winter', day: 30, cycle: 1 }, intervalTurns: 720 },
      { id: 'local_facility_due', firstDue: { season: 'summer', day: 30, cycle: 1 }, intervalTurns: 720 }
    ],
    contextSlots: [
      {
        id: 'local_facility_due',
        cases: [
          { terrainAny: ['forest', 'hills'], eventId: 'serf_pannage_due' },
          { settlementKindsAny: ['village'], eventId: 'serf_common_oven' }
        ],
        fallback: 'serf_mill_multure'
      }
    ],
    conditionalDuties: [
      { id: 'marriage_leave', eventId: 'serf_marriage_leave' },
      { id: 'officers_quartered', eventId: 'serf_officers_quartered' }
    ],
    rights: [
      { terrainAny: ['forest', 'hills', 'mountains'], rightId: 'deadwood_after_frost' },
      { terrainAny: ['farmland'], rightId: 'gleaning_after_harvest' }
    ],
    transitionTerms: { commutableDuties: ['week_work'] }
  },
  irrigated_fellah: {
    id: 'irrigated_fellah', systems:['manorial_tenure'], alsoUnder:['manorial_tenure'],
    priority: 300,
    name: 'Irrigated fellah tenure',
    desc: 'Household fields held through village custom, with shared waterwork and crop obligations.',
    nameKey: 'tenure_archetype_irrigated_fellah_name',
    summaryKey: 'tenure_archetype_irrigated_fellah_summary',
    workLabel: 'Farm and maintain irrigation',
    workDescription: 'Work the household fields and maintain the shared water on which they depend.',
    workLabelKey: 'tenure_work_irrigated_fellah_label',
    workDescriptionKey: 'tenure_work_irrigated_fellah_desc',
    selector: {
      faithAncestor: 'muslim',
      traditionsAny: ['middle_eastern', 'african', 'romance'],
      terrainAny: ['farmland', 'marsh'],
      minDev0: 4
    },
    duties: [
      { id: 'irrigation_labor', eventId: 'serf_weekwork_tally', firstDue: { season: 'spring', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'crop_share', eventId: 'serf_boon_harvest', firstDue: { season: 'autumn', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'waterworks_cartage', eventId: 'serf_bridge_cartage', firstDue: { season: 'summer', day: 30, cycle: 1 }, intervalTurns: 720 },
      { id: 'mill_share', eventId: 'serf_mill_multure', firstDue: { season: 'winter', day: 30, cycle: 1 }, intervalTurns: 720 }
    ],
    contextSlots: [],
    conditionalDuties: [
      { id: 'officers_quartered', eventId: 'serf_officers_quartered' }
    ],
    rights: ['irrigation_turn'],
    transitionTerms: { commutableDuties: ['irrigation_labor'] }
  },
  norse_coastal_service: {
    id: 'norse_coastal_service', systems:['manorial_tenure'], alsoUnder:['manorial_tenure','colonate'],
    priority: 550,
    name: 'Coastal household-service tenure',
    desc: 'A dependent household place held through shore work, boat service, and seasonal dues.',
    nameKey: 'tenure_archetype_norse_coastal_service_name',
    summaryKey: 'tenure_archetype_norse_coastal_service_summary',
    workLabel: 'Work boats and carry goods',
    workDescription: 'Labor for the household through boats, shore work, and local transport.',
    workLabelKey: 'tenure_work_norse_coastal_service_label',
    workDescriptionKey: 'tenure_work_norse_coastal_service_desc',
    selector: {
      yearMin: 375,
      cultureAncestorsAny: ['norse'],
      faithLawsAny: ['customary'],
      coastal: true,
      terrainAny: ['farmland', 'forest', 'hills', 'marsh'],
      settlementKindsAny: ['village', 'town']
    },
    duties: [
      { id: 'boat_service', eventId: 'serf_weekwork_tally', firstDue: { season: 'spring', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'seasonal_catch_share', eventId: 'serf_boon_harvest', firstDue: { season: 'autumn', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'shore_transport', eventId: 'serf_bridge_cartage', firstDue: { season: 'summer', day: 30, cycle: 1 }, intervalTurns: 720 }
    ],
    contextSlots: [],
    conditionalDuties: [
      { id: 'officers_quartered', eventId: 'serf_officers_quartered' }
    ],
    rights: ['customary_shore_landing'],
    transitionTerms: {
      commutableDuties: ['boat_service'],
      additionalDuty: {
        id:'authority_boat_service', eventId:'serf_weekwork_tally',
        firstDueSeason:'spring', intervalTurns:1440
      }
    }
  },
  pastoral_steppe: {
    id: 'pastoral_steppe', systems:['manorial_tenure'], alsoUnder:['manorial_tenure','colonate'],
    priority: 500,
    name: 'Pastoral dependent tenure',
    desc: 'A household place among the herds, held through pasture custom and seasonal service.',
    nameKey: 'tenure_archetype_pastoral_steppe_name',
    summaryKey: 'tenure_archetype_pastoral_steppe_summary',
    workLabel: 'Tend the herds',
    workDescription: 'Keep the herds, pasture, and seasonal service that sustain the household.',
    workLabelKey: 'tenure_work_pastoral_steppe_label',
    workDescriptionKey: 'tenure_work_pastoral_steppe_desc',
    selector: {
      yearMin: 375,
      faithLawsAny: ['customary'],
      traditionsAny: ['steppe', 'middle_eastern', 'other'],
      terrainAny: ['steppe'],
      settlementKindsAny: ['village'],
      dev0Max: 3
    },
    duties: [
      { id: 'herd_service', eventId: 'serf_weekwork_tally', firstDue: { season: 'spring', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'pasture_due', eventId: 'serf_pannage_due', firstDue: { season: 'autumn', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'seasonal_drove', eventId: 'serf_bridge_cartage', firstDue: { season: 'summer', day: 30, cycle: 1 }, intervalTurns: 720 }
    ],
    contextSlots: [],
    conditionalDuties: [
      { id: 'officers_quartered', eventId: 'serf_officers_quartered' }
    ],
    rights: ['customary_grazing_turn'],
    transitionTerms: {
      commutableDuties: ['herd_service'],
      additionalDuty: {
        id:'authority_herd_due', eventId:'serf_pannage_due',
        firstDueSeason:'autumn', intervalTurns:1440
      }
    }
  },
  woodland_dependence: {
    id: 'woodland_dependence', systems:['manorial_tenure'], alsoUnder:['manorial_tenure','colonate'],
    priority: 450,
    name: 'Woodland customary tenure',
    desc: 'A household clearing held through woodland labor, seasonal dues, and limited customary use.',
    nameKey: 'tenure_archetype_woodland_dependence_name',
    summaryKey: 'tenure_archetype_woodland_dependence_summary',
    workLabel: 'Work the woods and fields',
    workDescription: 'Tend the clearing and meet the woodland labor owed by the household.',
    workLabelKey: 'tenure_work_woodland_dependence_label',
    workDescriptionKey: 'tenure_work_woodland_dependence_desc',
    selector: {
      yearMin: 375,
      faithLawsAny: ['customary'],
      traditionsAny: ['slavic_baltic', 'uralic', 'other'],
      terrainAny: ['forest'],
      settlementKindsAny: ['village'],
      dev0Max: 3
    },
    duties: [
      { id: 'woodland_service', eventId: 'serf_weekwork_tally', firstDue: { season: 'spring', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'mast_due', eventId: 'serf_pannage_due', firstDue: { season: 'autumn', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'timber_cartage', eventId: 'serf_bridge_cartage', firstDue: { season: 'summer', day: 30, cycle: 1 }, intervalTurns: 720 },
      { id: 'deadwood_due', eventId: 'serf_deadwood_amerced', firstDue: { season: 'winter', day: 30, cycle: 1 }, intervalTurns: 720 }
    ],
    contextSlots: [],
    conditionalDuties: [
      { id: 'officers_quartered', eventId: 'serf_officers_quartered' }
    ],
    rights: ['storm_fallen_wood', 'seasonal_common_grazing'],
    transitionTerms: { commutableDuties: ['woodland_service'] }
  },
  pagan_household_service: {
    id: 'pagan_household_service', systems:['manorial_tenure'], alsoUnder:['manorial_tenure','colonate'],
    priority: 300,
    name: 'Household-service tenure',
    desc: 'A dwelling and subsistence use held under the authority of a master’s household.',
    nameKey: 'tenure_archetype_pagan_household_service_name',
    summaryKey: 'tenure_archetype_pagan_household_service_summary',
    workLabel: 'Work for your master',
    workDescription: 'Labor within the master’s household and its dependent fields.',
    workLabelKey: 'tenure_work_pagan_household_service_label',
    workDescriptionKey: 'tenure_work_pagan_household_service_desc',
    selector: {
      faithLawsAny: ['customary'],
      traditionsAny: ['west_european', 'celtic', 'slavic_baltic', 'uralic', 'other'],
      terrainAny: ['farmland', 'forest', 'hills', 'mountains']
    },
    duties: [
      { id: 'household_service', eventId: 'serf_weekwork_tally', firstDue: { season: 'spring', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'masters_harvest', eventId: 'serf_boon_harvest', firstDue: { season: 'autumn', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'local_heavy_service', intervalTurns: 720 }
    ],
    contextSlots: [
      {
        id: 'local_heavy_service',
        cases: [
          { terrainAny: ['forest', 'hills', 'mountains'], eventId: 'serf_deadwood_amerced', firstDue: { season: 'winter', day: 30, cycle: 1 } },
          { terrainAny: ['farmland'], eventId: 'serf_bridge_cartage', firstDue: { season: 'summer', day: 30, cycle: 1 } }
        ],
        fallback: 'serf_deadwood_amerced',
        fallbackFirstDue: { season: 'winter', day: 30, cycle: 1 }
      }
    ],
    conditionalDuties: [
      { id: 'officers_quartered', eventId: 'serf_officers_quartered' }
    ],
    rights: [],
    transitionTerms: {
      commutableDuties: ['household_service'],
      additionalDuty: {
        id:'authority_cartage', eventId:'serf_bridge_cartage',
        firstDueSeason:'summer', intervalTurns:1440
      }
    }
  },
  /* No fields: work in a house, at a garrison's gate or in a workshop. It
     covers captives no farming custom fits, cities, and dry or cold ground. */
  bound_house_service: {
    id: 'bound_house_service', systems:['colonate'], alsoUnder:['manorial_tenure','colonate'], underLord: true,
    priority: 250,
    name: 'House, garrison and workshop service',
    desc: 'The household has no fields. It is bound to a house, a garrison or a workshop and works there for its keep.',
    nameKey: 'tenure_archetype_bound_house_service_name',
    summaryKey: 'tenure_archetype_bound_house_service_summary',
    workLabel: 'Work in the house',
    workDescription: 'Cook, carry, mend and clean where the household is bound.',
    workLabelKey: 'tenure_work_bound_house_service_label',
    workDescriptionKey: 'tenure_work_bound_house_service_desc',
    selector: { anyOf: [
      { formedByAny: ['forced_settlement'] },
      { settlementKindsAny: ['city'],
        traditionsAny: ['byzantine_caucasian', 'slavic_baltic', 'uralic', 'steppe', 'middle_eastern', 'african', 'other'] },
      { settlementKindsAny: ['village'], terrainAny: ['desert', 'steppe', 'tundra'],
        traditionsAny: ['byzantine_caucasian', 'slavic_baltic', 'uralic', 'steppe', 'middle_eastern', 'african', 'other'] }
    ] },
    duties: [
      { id: 'household_service', eventId: 'bound_house_turn', firstDue: { season: 'spring', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'bound_post_work', intervalTurns: 720 }
    ],
    contextSlots: [
      {
        id: 'bound_post_work',
        cases: [
          { settlementKindsAny: ['town', 'city'], eventId: 'bound_workshop_turn', firstDue: { season: 'autumn', day: 30, cycle: 1 } }
        ],
        fallback: 'bound_garrison_turn',
        fallbackFirstDue: { season: 'autumn', day: 30, cycle: 1 }
      }
    ],
    conditionalDuties: [],
    rights: [],
    transitionTerms: { commutableDuties: ['household_service'] }
  },
  /* Recruits bought for a ruler's guard (data/rise_slave_soldiers.js). */
  guard_barracks: {
    id: 'guard_barracks', systems:['colonate'], alsoUnder:['manorial_tenure','colonate'], underLord: true,
    priority: 700,
    name: 'Barracks service',
    desc: 'You have no fields. You live in the barracks, train with the other recruits and serve in your master’s guard.',
    nameKey: 'tenure_archetype_guard_barracks_name',
    summaryKey: 'tenure_archetype_guard_barracks_summary',
    workLabel: 'Work in the barracks',
    workDescription: 'Feed the horses, clean the weapons and carry water for the guard.',
    workLabelKey: 'tenure_work_guard_barracks_label',
    workDescriptionKey: 'tenure_work_guard_barracks_desc',
    selector: { risePathsAny: ['guard_soldier', 'guard_soldier_muslim'] },
    duties: [
      { id: 'guard_drill', eventId: 'rise_guard_long_drill', firstDue: { season: 'spring', day: 45, cycle: 0 }, intervalTurns: 720 },
      { id: 'guard_watch', eventId: 'rise_guard_night_watch', firstDue: { season: 'autumn', day: 45, cycle: 0 }, intervalTurns: 720 }
    ],
    contextSlots: [],
    conditionalDuties: [],
    rights: [],
    transitionTerms: { commutableDuties: ['guard_watch'] }
  },
  dependent_farming: {
    id: 'dependent_farming', systems:['manorial_tenure'], alsoUnder:['manorial_tenure','colonate'],
    priority: 0,
    name: 'Dependent farming tenure',
    desc: 'A household holding used by local custom in return for labor and seasonal service.',
    nameKey: 'tenure_archetype_dependent_farming_name',
    summaryKey: 'tenure_archetype_dependent_farming_summary',
    workLabel: 'Work the family farm',
    workDescription: 'Work the customary holding and meet its seasonal service.',
    workLabelKey: 'tenure_work_dependent_farming_label',
    workDescriptionKey: 'tenure_work_dependent_farming_desc',
    selector: {},
    duties: [
      { id: 'customary_labor', eventId: 'serf_weekwork_tally', firstDue: { season: 'spring', day: 30, cycle: 0 }, intervalTurns: 720 },
      { id: 'seasonal_harvest', eventId: 'serf_boon_harvest', firstDue: { season: 'autumn', day: 30, cycle: 1 }, intervalTurns: 720 }
    ],
    contextSlots: [],
    conditionalDuties: [
      { id: 'officers_quartered', eventId: 'serf_officers_quartered' }
    ],
    rights: [],
    transitionTerms: {
      commutableDuties: ['customary_labor'],
      additionalDuty: {
        id:'authority_cartage', eventId:'serf_bridge_cartage',
        firstDueSeason:'summer', intervalTurns:1440
      }
    }
  }
};

FBDATA.tenureDuties = {
  estate_crop_share:{ name:'Estate crop share', desc:'Deliver the agreed share of the estate harvest to the possessor.' },
  estate_accounts:{ name:'Estate rent accounts', desc:'Meet the registered rent due and keep the household’s cultivation account.' },
  week_work: { name: 'Week-work tally', desc: 'Customary unfree labor owed on demesne land each week.' },
  demesne_harvest: { name: 'Boon harvest', desc: 'Additional seasonal harvest service on the lord’s demesne.' },
  tithe_sheaf: { name: 'Tithe sheaf', desc: 'A tenth part of grain and livestock owed to the parish church.' },
  local_facility_due: { name: 'Local facility due', desc: 'Customary toll or service owed for using estate facilities such as the mill, oven, or woods.' },
  irrigation_labor: { name: 'Irrigation maintenance', desc: 'Labor owed to clean canals and maintain shared water channels.' },
  crop_share: { name: 'Crop-share delivery', desc: 'Customary seasonal share of field harvest delivered to the estate.' },
  waterworks_cartage: { name: 'Waterworks cartage', desc: 'Carting timber, stone, and silt for communal irrigation channels and bridges.' },
  mill_share: { name: 'Mill multure', desc: 'Customary share of ground grain owed for using the estate mill.' },
  household_service: { name: 'Household service', desc: 'Subsistence labor and household tasks owed under the authority of the master.' },
  masters_harvest: { name: 'Master’s harvest', desc: 'Mandatory harvest labor on the master’s fields before household harvesting.' },
  local_heavy_service: { name: 'Heavy service due', desc: 'Mandatory heavy labor and cartage obligations owed to the master.' },
  bound_post_work: { name: 'Garrison or workshop turn', desc: 'A turn of work at the garrison or the workshop on top of the work of the house.' },
  guard_drill: { name: 'The long drill', desc: 'A month of hard drill with bow, lance and horse.' },
  guard_watch: { name: 'Night watch', desc: 'A turn on the palace wall at night.' },
  customary_labor: { name: 'Customary labor', desc: 'Seasonal manual service owed to the local authority under customary tenure.' },
  seasonal_harvest: { name: 'Seasonal harvest', desc: 'Mandatory field harvest assistance rendered under local custom.' },
  marriage_leave: { name: 'Marriage leave', desc: 'Customary dues and leave owed to the lord upon household marriage.' },
  officers_quartered: { name: 'Billeting and quartering', desc: 'Customary obligation to shelter and supply armed retainers during wartime.' },
  pannage_due: { name: 'Pannage due', desc: 'Customary toll paid for foraging swine in estate woodlands.' },
  common_oven: { name: 'Common oven due', desc: 'Customary toll owed for baking household loaves at the communal oven.' },
  deadwood_amerced: { name: 'Wood gathering due', desc: 'Amercement or service owed for taking gathered timber from woodland.' },
  bridge_cartage: { name: 'Bridge cartage', desc: 'Customary transport service for hauling bridge and roadway materials.' },
  herd_service: { name: 'Herd service', desc: 'A customary work turn tending animals under local authority.' },
  pasture_due: { name: 'Pasture due', desc: 'A customary share or service owed for the household’s assigned pasture use.' },
  seasonal_drove: { name: 'Seasonal drove', desc: 'Seasonal labor moving animals or supplies under local authority.' },
  woodland_service: { name: 'Woodland service', desc: 'Customary labor maintaining clearings and working woodland resources.' },
  mast_due: { name: 'Woodland mast due', desc: 'A customary share or service owed for seasonal woodland grazing.' },
  timber_cartage: { name: 'Timber cartage', desc: 'Customary transport labor hauling timber or woodland supplies.' },
  deadwood_due: { name: 'Deadwood boundary due', desc: 'A customary dispute or service concerning limited collection of fallen wood.' },
  boat_service: { name: 'Boat service', desc: 'A customary work turn repairing, loading, or rowing boats under local authority.' },
  seasonal_catch_share: { name: 'Seasonal catch share', desc: 'A customary share or labor demand tied to the season’s shore catch.' },
  shore_transport: { name: 'Shore transport', desc: 'Customary boat, landing, or shore carriage labor.' },
  authority_cartage: { name: 'Authority cartage', desc: 'Additional cartage imposed when a new authority reviews the household custom.' },
  authority_herd_due: { name: 'Authority herd due', desc: 'Additional herd service imposed when a new authority reviews the household custom.' },
  authority_boat_service: { name: 'Authority boat service', desc: 'Additional boat service imposed when a new authority reviews the household custom.' }
};

FBDATA.tenureRights = {
  estate_dwelling:{ name:'Estate dwelling use', desc:'Use the household’s estate dwelling while meeting the tenancy. This is not owned property.' },
  estate_cultivation:{ name:'Registered cultivation', desc:'Cultivate the household’s assigned fields under the estate register. Release conveys no land.' },
  deadwood_after_frost: { name: 'Deadwood gathering', desc: 'Customary right to collect fallen branches and deadwood for household fuel after frost.' },
  gleaning_after_harvest: { name: 'Post-harvest gleaning', desc: 'Customary right to glean remaining grain heads from harvested fields.' },
  irrigation_turn: { name: 'Irrigation turn', desc: 'Recognized customary rotational turn to draw water from shared irrigation channels.' },
  customary_grazing_turn: { name: 'Assigned grazing turn', desc: 'Limited customary access to an assigned grazing turn or area under local authority.' },
  storm_fallen_wood: { name: 'Storm-fallen wood', desc: 'Limited customary collection of wood brought down by storms.' },
  seasonal_common_grazing: { name: 'Seasonal common grazing', desc: 'Limited seasonal use of an assigned common grazing area.' },
  customary_shore_landing: { name: 'Customary shore landing', desc: 'Limited customary use of an assigned landing place for household work.' }
};

/* Bounded auctions remain generally available at a suitable market. Each lot
   family owns its selection weight and any extra national prerequisite, so a
   mod can change one family without gating the auction deed itself. */
FBDATA.auctionLotTypes = {
  item:{ weight:6 },
  enterprise:{ weight:3 },
  claim:{ weight:1, requiresTech:'notarial_contracts' }
};

/* Coin & Credit contracts. These are deliberately exact-term contracts, not
   annual percentage rates: markup is fixed when the agreement is signed and
   term is measured in 90-day seasons. Display names live in the UI so faith-
   appropriate complete phrases can be selected without putting grammar here. */
FBDATA.finance = {
  pledge: {
    maxPrincipal:400, markup:0.25, termSeasons:4, collateralRatio:0.70,
    lender:'moneychanger', defaultKind:'collateral', requiresTech:'standardized_coinage'
  },
  merchant: {
    maxPrincipal:100, markup:0.18, termSeasons:6,
    lender:'merchant_house', defaultKind:'revenue', requiresTech:'notarial_contracts'
  },
  revenue: {
    maxPrincipal:500, markup:0.15, termSeasons:8,
    lender:'lombard_house', defaultKind:'revenue', requiresTech:'exchequer_accounts'
  },
  tradePartnership: {
    termSeasons:4, risk:0.25, profitShare:0.45, requiresTech:'sea_loans'
  },
  tradeVenture: {
    stakes:[10,20,50],
    treasuryStakeShare:0.10,
    activeLimit:1,
    minDevelopment:4,
    timing:{ minimumDays:90, preparationDays:30 },
    outcomes:{
      cautious:[
        { below:0.10, outcome:'loss', multiplier:0 },
        { below:0.30, outcome:'partial', multiplier:0.75 },
        { below:0.95, outcome:'profit', multiplier:1.25 },
        { outcome:'exceptional', multiplier:1.60 }
      ],
      bold:[
        { below:0.25, outcome:'loss', multiplier:0 },
        { below:0.40, outcome:'partial', multiplier:0.50 },
        { below:0.93, outcome:'profit', multiplier:1.70 },
        { outcome:'exceptional', multiplier:2.75 }
      ]
    },
    modifiers:{
      stewardshipDivisor:200,
      guildDivisor:2,
      tradeHouse:0.03,
      householdBonusCap:0.20,
      destinationDevelopmentDivisor:100,
      destinationDevelopmentCap:0.08,
      routeRiskPerLeg:0.006,
      routeRiskCap:0.12
    },
    returnCargo:{
      ladingFeeRate:0.10,
      cautiousMultiplier:1.20,
      boldSuccessMultiplier:2.25,
      boldFailureMultiplier:0.35
    }
  }
};

/* Physical production, merchant networks and household demand are authored
   independently of enterprise ids and cosmetic standard names. */
FBDATA.enterpriseMechanics = {
  field_strip:{ output:{ provisions:1 } }, orchard_business:{ output:{ provisions:1 } },
  fishing_boat_business:{ output:{ provisions:1 }, maritimeWork:true },
  press_business:{ output:{ provisions:.45,luxuries:.55 } },
  workshop_business:{ output:{ wares:1 }, outputBySpecialization:{ smith:{ materials:1 }, cooper:{ transport:1 } }, monopoly:'craft' },
  market_stall_business:{ distribution:{ local:.08 }, monopoly:'trade' },
  trade_house_business:{ distribution:{ local:.07,overland:.08,water:.08 }, monopoly:'trade', tradeFinance:true }
};
FBDATA.specializationMarketEffects = {
  broker:{ local:.08 }, caravan_factor:{ overland:.12 }, maritime_factor:{ water:.16 }
};
FBDATA.householdStandardDemand = {
  board:{ provisions:1.8 }, wares:{ wares:1.4 }, quarters:{ materials:1.1 },
  luxuries:{ luxuries:1.4 }, transport:{ transport:1.5 },
  outfit_farmer:{ materials:.5,wares:.4 }, outfit_craftsman:{ materials:.5,wares:.4 },
  outfit_merchant:{ materials:.5,wares:.4,transport:.35 }, outfit_soldier:{ materials:.5,wares:.4,transport:.35 },
  outfit_monk:{ materials:.5,wares:.4 }, outfit_priest:{ materials:.5,wares:.4 }, outfit_noble:{ materials:.5,wares:.4 }
};

/* Contested office ranks route through the canonical appointment flows. */
FBDATA.religiousOfficeRanks = {
  catholic_monastic:{ abbot:"abbot", bishop:"bishop", abbeyCandidate:"prior" },
  catholic_clerical:{ bishop:"bishop" }
};

FBDATA.positionRules = { tutor:{ teaches:true }, councilman:{ localCouncil:true } };

/* Family herds (js/rise_herds.js), kept by households whose rise path names
   them. price and yield are gold at the ordinary price of the market basket;
   yield, breed and every loss share are for one animal or one herd of that
   kind. losses name the bad seasons below and raidLoss is what raiders take.
   Shares are rounded up to whole animals. */
FBDATA.herdKinds = {
  sheep:{ name:'Sheep and goats', icon:'🐑', price:12, yield:0.3, breed:0.12, breedSeasons:['spring'],
    marketBasket:{ provisions:0.7, wares:0.3 },
    losses:{ herd_hard_winter:0.2, herd_drought:0.15 }, raidLoss:0.2 },
  cattle:{ name:'Cattle', icon:'🐄', price:24, yield:0.55, breed:0.08, breedSeasons:['spring'],
    marketBasket:{ provisions:0.7, materials:0.1, transport:0.2 },
    losses:{ herd_hard_winter:0.2, herd_drought:0.25 }, raidLoss:0.25 },
  horses:{ name:'Horses', icon:'🐎', price:36, yield:0.8, breed:0.06, breedSeasons:['spring'],
    marketBasket:{ transport:0.8, provisions:0.2 },
    losses:{ herd_hard_winter:0.1, herd_drought:0.2 }, raidLoss:0.3 },
  camels:{ name:'Camels', icon:'🐫', price:44, yield:0.9, breed:0.04, breedSeasons:['spring'],
    marketBasket:{ transport:0.8, wares:0.2 },
    losses:{ herd_hard_winter:0.25, herd_drought:0.05 }, raidLoss:0.25 }
};

/* Bad seasons. One can come only in a county whose local season kind
   (data/climate.js) is listed, with the chance of the county's climate zone
   or else the plain chance. cause picks the words the player reads. */
FBDATA.herdPerils = {
  herd_hard_winter:{ cause:'cold', seasonKinds:['winter'], chance:0.15, zones:{ steppe:0.25, continental:0.2 } },
  herd_drought:{ cause:'dry', seasonKinds:['summer', 'dry_summer', 'hot_dry'], chance:0.05,
    zones:{ steppe:0.15, arid:0.2, mediterranean:0.1 } }
};
