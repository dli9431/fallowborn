/* Scheduled gatherings. Numeric terms are underlying gold, not display money. */
window.FBDATA = window.FBDATA || {};
FBDATA.tournaments = {
  duration:7, noticeMin:60, noticeMax:180, spacing:360, worldCap:64,
  summaryCap:32, contactCap:8, participantCap:48, servicePremium:2,
  scales:{
    local:{ name:'Local games', tier:3, minimum:500, multiplier:2, difficulty:3, prestige:8 },
    regional:{ name:'Regional games', tier:4, minimum:2500, multiplier:4, difficulty:5, prestige:18 },
    grand:{ name:'Grand games', tier:6, minimum:10000, multiplier:8, difficulty:7, prestige:35 }
  },
  /* A programme's variants rename one edition: the first variant whose
     conditions the host meets (faithTraditions, cultureTraditions) or whose
     whileUnavailable programme is outside the current period. */
  programmes:{
    martial:{ name:'Martial games', headline:'melee',
      variants:[{ name:'Martial exercises and open games', whileUnavailable:'lists' }] },
    mounted:{ name:'Mounted martial games', headline:'melee',
      variants:[{ name:'Furusiyya and open games', faithTraditions:['furusiyya'] }] },
    lists:{ name:'Tournament lists', headline:'joust', yearMin:1100, requiresTech:'cavalry_lances' },
    foot_races:{ name:'Foot races and mock battles', headline:'melee', eras:['late_antique'] },
    horse_races:{ name:'Horse races and open contests', headline:'horse_race', eras:['late_antique'] },
    circus_races:{ name:'Circus races and shows', headline:'chariot_race', eras:['late_antique'] }
  },
  tracks:{
    joust:{ name:'Jousting', contest:true, elite:true, male:true, skill:'mar', injury:0.12, severe:0.008 },
    melee:{ name:'Team melee', contest:true, elite:true, male:true, skill:'mar', injury:0.09, severe:0.005 },
    archery:{ name:'Open archery', contest:true, male:true, skill:'mar', injury:0.015, severe:0.001 },
    wrestling:{ name:'Open wrestling', contest:true, male:true, skill:'mar', injury:0.07, severe:0.003 },
    perform:{ name:'Performing', contest:true, skill:'dip', injury:0, severe:0 },
    footrace:{ name:'Foot race', contest:true, male:true, skill:'mar', injury:0.015, severe:0.001 },
    horse_race:{ name:'Horse race', contest:true, elite:true, male:true, skill:'mar', injury:0.06, severe:0.004 },
    chariot_race:{ name:'Chariot race', contest:true, elite:true, male:true, skill:'mar', injury:0.11, severe:0.008 },
    trade:{ name:'Market trading', skill:'ste', career:'merchant' },
    carrying:{ name:'Carrying and setting tables', skill:'ste', wage:1.2 },
    kitchens:{ name:'Kitchen service', skill:'ste', wage:1.2 },
    stables:{ name:'Stable work', skill:'mar', wage:1.5 },
    repairs:{ name:'Repairs', skill:'ste', career:'craftsman', wage:1.8 },
    guarding:{ name:'Guard duty', skill:'mar', career:'soldier', male:true, wage:1.5 },
    treatment:{ name:'Treatment', skill:'lea', career:'physician', wage:1.5 },
    watch:{ name:'Spectating and company', skill:'dip' }
  },
  tactics:{
    conservative:{ name:'Conservative', power:-1, fatigue:1, risk:0.55 },
    balanced:{ name:'Balanced', power:0, fatigue:2, risk:1 },
    aggressive:{ name:'Aggressive', power:2, fatigue:4, risk:1.8 },
    assist:{ name:'Assist a teammate', power:-1, fatigue:2, risk:0.7 }
  }
};

/* Behaviour is separate from presentation so older complete content records
   and their fingerprints retain their meaning. New ids supply both records. */
FBDATA.tournamentRules = {
  legacyProgrammeCapability:'couched_lance', defaultTactic:'balanced', unattendedTactic:'conservative', defaultScale:'local', spectatorTrack:'watch',
  scales:{
    local:{ capacityBand:0, venueKinds:[], serviceCommission:0, aiPriority:0 },
    regional:{ capacityBand:1, venueKinds:['town','city'], serviceCommission:2, aiPriority:10 },
    grand:{ capacityBand:2, venueKinds:['city'], serviceCommission:4, aiPriority:20 }
  },
  programmes:{
    martial:{ contests:['melee','archery','wrestling','perform'], priority:10 },
    mounted:{ contests:['melee','archery','wrestling','perform'], priority:30,
      faithTraditions:['furusiyya'], cultureTraditions:['steppe'] },
    lists:{ contests:['joust','archery','wrestling','perform'], priority:20, capability:'couched_lance' },
    /* Late antique hosts choose among these by default. Circus races need a
       city in a county whose main culture kept circuses. */
    foot_races:{ contests:['melee','footrace','wrestling','perform'], priority:25 },
    horse_races:{ contests:['horse_race','archery','wrestling','perform'], priority:45,
      cultureTraditions:['steppe','middle_eastern','celtic','other'] },
    circus_races:{ contests:['chariot_race','footrace','wrestling','perform'], priority:40,
      venueKinds:['city'], venueCultures:['roman','greek','syriac','coptic'] }
  },
  tracks:{
    joust:{ resolution:'duel', prize:'headline', capability:'couched_lance', loseForfeit:true },
    melee:{ resolution:'team', prize:'headline' },
    archery:{ resolution:'score', prize:'archery', serf:true, openVictory:true },
    wrestling:{ resolution:'duel', prize:'wrestling', serf:true, openVictory:true },
    perform:{ resolution:'score', prize:'perform', averageSkills:['dip','lea'] },
    footrace:{ resolution:'score', prize:'archery', serf:true, openVictory:true },
    horse_race:{ resolution:'score', prize:'headline', equipment:false },
    chariot_race:{ resolution:'score', prize:'headline', equipment:false },
    trade:{ stake:10 },
    carrying:{ serf:true }, kitchens:{ serf:true }, stables:{ serf:true },
    repairs:{ serf:true }, guarding:{ serf:true }, treatment:{ serf:true }, watch:{ serf:true }
  },
  tactics:{
    conservative:{}, balanced:{}, aggressive:{}, assist:{ resolutions:['team'], teamPower:2 }
  },
  /* ----- Court life as data: gathering constants -----
     Values js/tournaments.js formerly fixed, unchanged. aiHosting is the
     seasonal AI hosting roll and reserve; funding splits an edition's
     budget, prizeAccounts dividing the prize half among the four retained
     escrow accounts; staff sizes the reserved workforce; power, odds and
     fees are the contest formulas and elite entry fee; incidentDays are the
     edition days of host and participant incidents. A runtime mod merges
     each group field by field. Schema: docs/MODDING.md (Court life as data). */
  aiHosting:{ chance:0.12, reserveMinimum:500, reserveIncome:4, reserveMargin:500 },
  funding:{ prizeShare:0.5, servicesShare:0.3,
    prizeAccounts:{ headline:0.5, archery:0.125, wrestling:0.125, perform:0.25 } },
  staff:{ wageUnit:4, dailyShare:0.6, days:7 },
  power:{ healthPivot:7, entrantHealth:0.3, characterHealth:0.4, fatigue:0.65,
    gearMax:3, gearBattle:20, gearSponsored:1 },
  odds:{ base:0.5, spread:24, min:0.08, max:0.92, injuryMax:0.6, injuryFatigue:10 },
  fees:{ min:2, max:25, fundingDivisor:500 },
  incidentDays:{ field:0, security:3, preparation:2, result:3, offer:4, celebration:6 },
  /* ----- end court life gathering constants ----- */
  /* ----- Court life as data: AI hosting profiles -----
     AI hosting terms by government form or culture (with lineage). The
     highest priority profile matching an AI host replaces the aiHosting
     fields it names and may weight the programmes it books; a host no
     profile matches keeps aiHosting and the default programme. Schema:
     docs/MODDING.md (Court life as data: gatherings). */
  hostingProfiles:{
  }
  /* ----- end AI hosting profiles ----- */
};
