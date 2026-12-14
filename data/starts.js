/* Fallowborn — authored new-campaign scenarios and family shapes.
   Definitions materialize ordinary save-format-3 state once, at campaign
   creation. The engine retains character wiring, validation, and sequencing.

   A scenario carries its own start rules as data:
     bookmarkIds, eras: where it is offered (both optional; eras match the
       bookmark's era)
     alwaysUnlocked: skips the starting-rank progression lock
     hidden: rejects picker, start-code and direct creation until accepted
     rulerRealmId, governmentForm, characterName: adopt a fixed existing court
     onboarding: selects the ruler checklist for an existing-ruler opening
     familyPresets: the allowed family shapes in picker order, each with
       optional authored name and diff labels; the first is the default
     tracks: player-track stories attached at creation (js/stories.js)
     trackLocations: optional { trackId:[countyIds] }; a listed track attaches
       only to a beginning in one of its counties, elsewhere the start is an
       ordinary household
     birthplaces: optional typed rule for where the start may begin
       (institutions, capitalsOf, realms, counties, storyCounties); see
       FB.startBirthplaces in js/starts.js
     intro, intro_f, intro_muslim, intro_other: the opening text
     pathIntros: for a bound start, { risePathId:text }; a household on a
       listed rise path opens with that text and the character screen names
       the path's bound rank. Quick Starts keep the text above */
window.FBDATA = window.FBDATA || {};

(function () {
  'use strict';

  FBDATA.startScenarios = [
    { id:'peroz_476', bookmarkIds:['476'], alwaysUnlocked:true,
      rulerRealmId:'sasanian_476', governmentForm:'aristocratic_monarchy', fixedProvinceId:'baghdad',
      characterName:'Peroz', sex:'m', startCulture:'persian', startReligion:'zoroastrian',
      name:'Peroz and the magnate court', desc:'You rule Persia from Ctesiphon as King of Kings. The great houses want lighter burdens, and who will follow you is not yet settled.',
      tier:7, profession:'noble', gold:120, prestige:180, piety:20,
      familyPresets:{ standard:{ name:'The royal house at Ctesiphon', diff:'age 46 · King of Kings',
        desc:'Your brother Balash and your young children live at Ctesiphon, under your late father Yazdegerd II and the line of Sasan.' } }, tracks:[], onboarding:'ruler',
      intro:'You are Peroz, King of Kings at Ctesiphon. The great houses expect lighter burdens, and your brother Balash may claim the throne after you. Start with Public administration in Deeds.' },
    { id:'nepos_476', bookmarkIds:['476'], alwaysUnlocked:true,
      rulerRealmId:'croatia', governmentForm:'roman_civic', fixedProvinceId:'split',
      characterName:'Julius Nepos', sex:'m', startCulture:'roman', startReligion:'nicene',
      name:'Julius Nepos at Salona',
      desc:'You rule Dalmatia from Salona and still claim the western imperial office. Italy has passed to Orestes and his son Romulus at Ravenna.',
      tier:6, profession:'noble', gold:120, prestige:180, piety:20,
      familyPresets:{ standard:{ name:'The court at Salona', diff:'age 46 · claimant to the West', desc:'Your wife from the eastern court lives beside you at Salona, carrying on the line of your late father Nepotianus and uncle Marcellinus.' } },
      tracks:['nepos_track_476'], onboarding:'ruler',
      intro:'You are Julius Nepos, ruling Dalmatia from Salona. Orestes drove you out of Italy in 475, and his son Romulus now holds the western office at Ravenna. To march on Ravenna from your claim, you first need the eastern court’s recognition. Open the western claim story in Deeds to seek it or to settle for Dalmatia.' },
    { id:'odoacer_476', bookmarkIds:['476'], alwaysUnlocked:true,
      rulerRealmId:'federates_476', governmentForm:'federate_polity', fixedProvinceId:'pavia',
      characterName:'Odoacer', sex:'m', startCulture:'gothic', startReligion:'homoian',
      name:'Odoacer and the federate host',
      desc:'You lead an unpaid federate host camped near Ticinum, with no land of your own. The court at Ravenna must meet your soldiers’ demands or face them.',
      tier:4, profession:'soldier', gold:0, prestige:120, piety:0,
      familyPresets:{ standard:{ name:'The commander’s household', diff:'age 43 · leader of the host', desc:'Your wife Sunigilda and young son Thela share the camp near Ticinum, while your brother Onoulphus serves in the East.' } },
      onboarding:'ruler',
      intro:'You are Odoacer, leading the unpaid federate host camped near Ticinum. Your soldiers want land in Italy, and Orestes will not give it. Open the western court story in Deeds to take service or march on Ravenna.' },
    { id:'syagrius_476', bookmarkIds:['476'], alwaysUnlocked:true,
      rulerRealmId:'west_francia', governmentForm:'roman_civic', fixedProvinceId:'laon',
      characterName:'Syagrius', sex:'m', startCulture:'roman', startReligion:'nicene',
      name:'Syagrius at Soissons',
      desc:'You rule a Roman domain in northern Gaul from Soissons, between the Franks and the Goths. A new Frankish ruler may come for your lands.',
      tier:6, profession:'noble', gold:120, prestige:150, piety:10,
      familyPresets:{ standard:{ name:'The court at Soissons', diff:'age 46 · ruler in northern Gaul', desc:'You keep court at Soissons without spouse or heir, carrying on the domain of your late father Aegidius.' } },
      onboarding:'ruler',
      intro:'You are Syagrius, ruling a Roman domain in northern Gaul from Soissons. Childeric leads the Franks to your north, and the Goths hold lands to your south. If Childeric’s son Clovis succeeds him, Clovis may march on Soissons from 486. Open your court agenda in Deeds to begin.' },
    { id:'federate_476', bookmarkIds:['476'],
      alwaysUnlocked:true,
      name:'Federate Soldier',
      desc:'A free soldier in a federate host serving the western court. The host lives on promised pay and land, and every court it serves wants something different. Earn wages, keep your household fed and seek a command.',
      tier:1, sex:'m', profession:'soldier', gold:20, prestige:5, piety:0,
      startAge:24, startCulture:'gothic', startReligion:'homoian',
      startEffects:{ skills:{ mar:2 },
        items:[{ item:'ash_spear', quality:'plain', equip:'rightHand' }] },
      familyPresets:{
        standard:{ name:'Free household', diff:'age 24 · federate service' }
      },
      tracks:['federate_track_476'], trackLocations:{ federate_track_476:['ravenna'] },
      /* a federate host's camp, or where the role's own story places its host */
      birthplaces:{ capitalsOf:['federate_polity'], storyCounties:true },
      intro:'You are {name}, a free federate soldier of {province}. The host lives on promised pay, and the courts it serves each want a different settlement. Your household can work and trade while you decide whom to serve. At Ravenna, the western court story in Deeds follows the host’s pay dispute, where you may win a name for yourself or seek a command.' },
    { id:'colonus_476', bookmarkIds:['476'], systems:['colonate'], alwaysUnlocked:true,
      /* Estate tenure is positively scoped: regional imperial estates and the
         authored Gallic and African estate archetypes. */
      birthplaces:{ realms:['italy','croatia','byzantium'],
        counties:['laon','paris','reims','orleans','lyon','arles','toulouse','bordeaux',
          'tunis','kairouan','tripoli','sirte'] },
      name:'Colonus', desc:'A Roman tenant household bound to an estate. Meet crop and account dues, earn the possessor’s consent, buy release or risk flight.',
      tier:0, profession:'colonus', gold:5, prestige:0, piety:0,
      startAge:24, startCulture:'roman', startReligion:'nicene',
      familyPresets:{
        standard:{ name:'Young tenant household', diff:'age 24 · parents and siblings' },
        established:{ name:'Established tenant household', diff:'spouse and young children' }
      },
      intro:'You are {name}, a colonus of {province}. Your household works an estate’s fields and lives under its roof, but neither is yours, and the crop and account dues come round however you spend your days. Open Review estate & freedom in Deeds to meet the possessor, see what you owe and weigh the ways out: buying release, joining the army or the church with the possessor’s consent, or running. Buying release frees your spouse and descendants with you, while parents and siblings must be paid for separately. Running away wins you no charter of freedom.' },
    { id:'curialis_476', bookmarkIds:['476'], alwaysUnlocked:true,
      name:'Curialis', desc:'A Roman civic household in a council city, keeping accounts, taxes and public duties alive while distant courts and armies decide the empire’s fate. Serve the council, seek a local mandate or look after your family.',
      tier:2, profession:'curialis', gold:80, prestige:30, piety:10,
      startAge:30, startCulture:'roman', startReligion:'nicene',
      startEffects:{ skills:{ ste:2, lea:2 }, careerExperience:5 },
      familyPresets:{
        established:{ name:'Civic household', diff:'age 30 · spouse and young children' },
        standard:{ name:'Unmarried curialis', diff:'age 30 · parents and siblings' }
      },
      tracks:['curialis_track_476'], trackLocations:{ curialis_track_476:['ravenna'] },
      birthplaces:{ institutions:['council'] },
      intro:'You are {name}, a curialis of {province}. Civic accounts and family obligations fill your days while distant courts and hosts negotiate. A council mandate can bring standing, but it does not give you the city’s land or treasury. At Ravenna, your civic story in Deeds follows the western court’s mandate; elsewhere, keep working for your household. Rank & Realm shows your own standing and what any appointment lets you do.' },
    { id:'farmer_476', bookmarkIds:['476'], alwaysUnlocked:true,
      name:'Free Farming Household',
      desc:'Farm a small plot of your own, anywhere from British valleys to Persian canals, while old empires and new kings contend.',
      tier:1, profession:'farmer', gold:20, prestige:5, piety:0,
      startEffects:{ landPlots:1 },
      intro:'You are {name}, a free farmer of {province}. Your neighbors, fields and family have their own needs while distant courts bargain and fight.' },
    { id:'craftsman_476', bookmarkIds:['476'], alwaysUnlocked:true,
      name:'Artisan’s Apprentice',
      desc:'Learn a trade at the bench, from Roman towns to Persian bazaars, and earn your keep while courts rise and fall.',
      tier:1, profession:'craftsman', gold:15, prestige:5, piety:0,
      intro:'You are {name}, learning a craft in {province}. Work, household ties and the local market offer a place to begin your family’s story.' },
    { id:'cleric_476', bookmarkIds:['476'], alwaysUnlocked:true,
      name:'Religious Household',
      desc:'Serve your community’s faith with letters and prayer while the old order shifts around it.',
      tier:1, profession:'monk', gold:2, prestige:0, piety:25,
      intro:'You are {name}, serving your faith in {province}. Prayer, study and neighbors’ needs give your household a place in the community.' },
    { id:'farmer_493', bookmarkIds:['493'], alwaysUnlocked:true,
      name:'Free Farming Household',
      desc:'A free household with a small plot among the late Roman communities.',
      tier:1, profession:'farmer', gold:20, prestige:5, piety:0,
      startEffects:{ landPlots:1 },
      intro:'You are {name}, a free farmer of {province}. Courts change and armies pass, while your household tends its plot and decides where to seek a living.' },
    { id:'craftsman_493', bookmarkIds:['493'], alwaysUnlocked:true,
      name:'Artisan’s Apprentice',
      desc:'Learn a skilled trade in a late Roman town.',
      tier:1, profession:'craftsman', gold:15, prestige:5, piety:0,
      intro:'You are {name}, learning a craft in {province}. Workshop orders and household obligations fill your days; a new ruler has not changed the work already on your bench.' },
    { id:'cleric_493', bookmarkIds:['493'], alwaysUnlocked:true,
      birthplaces:{ institutions:['see','patriarchate'] },
      name:'Church Household',
      desc:'Begin in local religious service with letters and piety.',
      tier:1, profession:'monk', gold:2, prestige:0, piety:25,
      startCulture:'roman', startReligion:'nicene',
      intro:'You are {name}, serving the church in {province}. Letters, prayer and neighbors’ needs give your household a place in the city. Local religious authority remains separate from the ruling court.' },
    { id:'curialis_493', bookmarkIds:['493'], alwaysUnlocked:true,
      birthplaces:{ institutions:['council'] },
      startCulture:'roman', startReligion:'nicene',
      name:'Curialis',
      desc:'Keep civic accounts for a council city in the new kingdoms.',
      tier:2, profession:'curialis', gold:80, prestige:30, piety:10,
      startAge:30, startEffects:{ skills:{ste:2,lea:2}, careerExperience:5 },
      familyPresets:{ established:{ name:'Civic household', diff:'age 30 · spouse and young children' },
        standard:{ name:'Unmarried curialis', diff:'age 30 · parents and siblings' } },
      intro:'You are {name}, a curialis of {province}. New kings hold the courts, yet the city still needs its records. Work for your household, deal with the council, and seek an ordinary appointment without inheriting an earlier court dispute.' },
    /* Estate tenants of these years: the papyri on estates near Ravenna and
       Syracuse, and Pope Gelasius's letters on the church's tenants around
       Rome and in Picenum. */
    { id:'colonus_493', bookmarkIds:['493'], systems:['colonate'], alwaysUnlocked:true,
      birthplaces:{ counties:['roma','ravenna','ancona','siracusa'] },
      name:'Colonus', desc:'A tenant household bound to an Italian estate as Theoderic takes over from Odoacer. Meet crop and account dues, earn the possessor’s consent, buy release or risk flight.',
      tier:0, profession:'colonus', gold:5, prestige:0, piety:0,
      startAge:24, startCulture:'roman', startReligion:'nicene',
      familyPresets:{
        standard:{ name:'Young tenant household', diff:'age 24 · parents and siblings' },
        established:{ name:'Established tenant household', diff:'spouse and young children' }
      },
      intro:'You are {name}, a colonus of {province}. A new king rules Italy, but the estate still has your household on its register. You work its fields, owe it crop and account dues and may not simply leave. Open Review estate & freedom in Deeds to meet the possessor, see what you owe and weigh the ways out.' },
    { id:'serf', eras:['early_medieval','high_medieval'], name:'Serf',
      desc:'Bound to the land, with no property or freedom.',
      tier:0, profession:'farmer', gold:5, prestige:0, piety:0,
      intro:'You are {name}, a serf of {province}. The lord owns your labor; the church owns your Sundays; the soil will own your bones — unless you claw your way to something more.',
      pathIntros:{
        anglo_saxon:'You are {name}, born into bondage in {province}. You work another household’s land before your own, and the law counts you far below a free ceorl. A way out can be found, for you and perhaps for your children.',
        gaelic:'You are {name}, a bound tenant in {province}. Your family works a lord’s land and herds and cannot walk away from them. Cattle, kin and a lord’s favor decide who rises here.',
        brythonic:'You are {name}, born into bondage in {province}. Your family has no share among the free kindred and owes work and food to another house. Land and a free kindred’s name lie far above you.',
        byzantine:'You are {name}, a bound tenant in {province}. The land you work belongs to another, and so do a share of its crop and many of your days. The empire’s wars and taxes reach even this field.',
        byzantine_pronoia:'You are {name}, a paroikos of {province}. You farm land held under a lord, and owe rent, dues and days of work for it. Your children are born into the same register unless you change it.',
        byzantine_communities:'You are {name}, bound to work in {province}, in a household that keeps its own worship. Your labor is owed to another. Trade, learning and your own community offer what public office will not.',
        islamic_kin:'You are {name}, a bound worker in {province}. You labor for another household and have no standing of your own. A person who goes free usually keeps a tie with the family that freed them.',
        islamic_clients:'You are {name}, a bound worker in {province}. Your labor belongs to another household. Freedom here often brings a patron with it, and service to that patron can lead further.',
        islamic_city:'You are {name}, a bound worker in {province}. Your labor belongs to another household, in a land of markets, schools and tax registers. First you must win your freedom.',
        islamic_schools:'You are {name}, a bound worker in {province}. Your labor belongs to another household, while officers live on district taxes and schools draw students. First you must win your freedom.',
        islamic_communities:'You are {name}, a bound worker in {province}, born to a community that keeps its own worship. Your labor belongs to another household. Trade, healing and letters may serve you once you are free.',
        norse_early_halls:'You are {name}, a thrall in {province}. You work for another family’s hall and fields and own little that you can call your own. Your master’s word weighs more than yours.',
        norse_old_custom:'You are {name}, a thrall in {province}. You work your master’s farm and have no voice at the assembly. A freed thrall still owes the old master respect, but the road goes on from there.',
        norse_kings_men:'You are {name}, a thrall in {province}. You work your master’s farm. Priests call it a good deed to free a thrall, but the choice is your master’s.',
        slavic_old_custom:'You are {name}, a bound worker in {province}. You work for another household and stand outside the commune of free farmers. The village remembers who was brave and who kept their word.',
        slavic_princes_men:'You are {name}, a bound worker in {province}. A great household holds your labor, and a prince’s men decide much that happens here. You may not leave without its consent.',
        slavic_estates_towns:'You are {name}, a bound peasant of {province}. You owe a lord rent and work. New villages and growing towns draw people who have the right to move, and you do not have it yet.',
        rus_old_custom:'You are {name}, a bound worker in {province}. You serve another household and stand outside the commune. Rivers, trade and war carry people far from where they began.',
        rus_boyar_service:'You are {name}, a bound worker in {province}. Your work belongs to a great household, until a debt is paid, a master relents or you take your own way out.',
        baltic_hillforts:'You are {name}, held in bondage near the hill forts of {province}. You work for a free household that keeps you. Those who defend the fort are remembered.',
        finnic_hunting_grounds:'You are {name}, held in bondage in {province}. You work for a household that lives by farm, forest and water. Furs, patience and courage can change a person’s place.',
        baltic_finnic_christian:'You are {name}, a bound peasant of {province}. You owe a lord work and a share of what you raise. A new church and new law have not lifted that debt.',
        steppe_court_riders:'You are {name}, a captive servant in a camp near {province}. You tend another family’s animals and move when the camp moves. Riders who prove themselves can be heard.',
        steppe_river_herders:'You are {name}, a bound herder of {province}. The animals you tend belong to others. Herds of your own are the first step away from this.',
        steppe_magyar_estate:'You are {name}, a bound servant of {province}. You owe your work to a landed household, a church or a royal castle. Freedom, then land, stand between you and the people who give orders.',
        steppe_magyar_camp:'You are {name}, a bound servant in {province}. You tend another household’s herds and fields. A clan remembers who rode with it.',
        steppe_turkic_grant:'You are {name}, a bound servant in {province}. You work for a household that answers to a commander. Service and a patron count for much once you are free.',
        steppe_turkic_camp:'You are {name}, a bound herder of {province}. The herds you tend belong to others. A free rider with animals and a leader’s trust stands far higher.',
        steppe_mongol_camp:'You are {name}, a bound servant in a camp near {province}. You serve another family and move with its herds. A commander’s notice can change a life.',
        steppe_khazar_household:'You are {name}, a bound servant of {province}. You serve a household that lives by its herds and its trade. First you must win your freedom.'
      } },
    { id:'farmer', eras:['early_medieval','high_medieval'], name:'Free Farmer',
      desc:'Free, with a small plot and modest savings.',
      tier:1, profession:'farmer', gold:20, prestige:5, piety:0,
      startEffects:{ landPlots:1 },
      intro:'You are {name}, a free farmer of {province}. Your land is small, your debts are few, and your ambitions need not be.' },
    { id:'apprentice', eras:['early_medieval','high_medieval'], name:'Craftsman’s Apprentice',
      desc:'Train in a skilled trade under a master.',
      tier:1, profession:'craftsman', gold:15, prestige:5, piety:0,
      intro:'You are {name}, apprenticed to a master of the craft in {province}. Your hands are learning what your purse will someday know.' },
    { id:'monk', eras:['early_medieval','high_medieval'], name:'Novice of the Faith',
      desc:'Begin in religious service with education and piety.',
      tier:1, profession:'monk', gold:2, prestige:0, piety:25,
      intro:'You are Brother {name} of {province}, newly sworn. Letters, prayer, and patience can raise a nobody higher than any sword — but a dynasty will need... arrangements.',
      intro_f:'You are Sister {name} of {province}, newly sworn. Letters, prayer, and patience can raise a nobody higher than any sword — but a dynasty will need... arrangements.',
      intro_muslim:'You are {name}, a student of the madrasa of {province}. Ink, memory, and the law can raise a nobody higher than any sword — and unlike the Christians’ monks, a scholar may yet marry and found a house.',
      intro_other:'You are {name}, a novice of the faith in {province}. Letters, devotion, and patience can raise a nobody higher than any sword — but a dynasty will need... arrangements.' },
    { id:'soldier', eras:['early_medieval','high_medieval'], name:'Man-at-Arms',
      desc:'Earn wages and status through military service.',
      tier:1, profession:'soldier', gold:10, prestige:10, piety:0, sex:'m',
      startEffects:{
        skills:{ mar:3 },
        items:[
          { item:'ash_spear', quality:'plain', equip:'rightHand' },
          { item:'padded_jack', quality:'plain', equip:'body' }
        ]
      },
      intro:'You are {name}, a spear in the service of the lord of {province}. Wages are thin, but battlefields are where nobodies become somebodies.' },
    { id:'knight', eras:['early_medieval','high_medieval'], name:'Hedge Knight',
      desc:'A trained warrior of noble birth with little money.',
      tier:2, profession:'noble', gold:40, prestige:60, piety:0,
      startEffects:{
        skills:{ mar:4 }, focus:'train_arms',
        items:[
          { item:'broad_sword', quality:'well', equip:'rightHand' },
          { item:'round_shield', quality:'plain', equip:'leftHand' }
        ]
      },
      intro:'You are {name}, gently born and poorly landed. The gentry’s door is open; the baron’s hall is the next to force.' },
    { id:'baron', eras:['early_medieval','high_medieval'], name:'Petty Baron',
      desc:'Rule a small barony under a powerful liege.',
      tier:3, profession:'noble', gold:80, prestige:150, piety:0,
      intro:'You are {name}, Baron in {province}, sworn to {realm}. Your tower is small and your ambitions are welcome to be otherwise.' },
    /* One household at each later date's headline place. Like the Pontic
       household, a date-specific beginning is always open. */
    { id:'toledo_household_711', bookmarkIds:['711'], alwaysUnlocked:true,
      fixedProvinceId:'toledo', startCulture:'hispano_roman', startReligion:'catholic',
      name:'Toledo Household',
      desc:'Keep a craftsman’s house in Toledo, the Gothic royal city, as rival kings face a crossing from North Africa.',
      tier:1, profession:'craftsman', gold:15, prestige:5, piety:0,
      intro:'You are {name}, a free craftsman of {province}. The royal city waits on news from the south, where rival Gothic kings and a force from North Africa contend. Your workshop and household carry on whichever court prevails.' },
    { id:'aachen_household_800', bookmarkIds:['800'], alwaysUnlocked:true,
      fixedProvinceId:'aachen', startCulture:'frankish', startReligion:'catholic',
      name:'Aachen Household',
      desc:'Farm your own plot at Aachen, seat of Charlemagne’s palace, as news of his imperial crown arrives from Rome.',
      tier:1, profession:'farmer', gold:20, prestige:5, piety:0,
      startEffects:{ landPlots:1 },
      intro:'You are {name}, a free farmer of {province}. The palace draws officials, clergy and petitioners, and news of the imperial crown has crossed the Alps. Your fields and family come first, though the court’s business may still reach your door.' },
    { id:'constantinople_household_1204', bookmarkIds:['1204'], alwaysUnlocked:true,
      fixedProvinceId:'constantinople', startCulture:'greek', startReligion:'orthodox',
      name:'Constantinople Household',
      desc:'Keep an artisan’s shop in Constantinople under its new Latin rulers, and choose which of the city’s communities is yours.',
      tier:1, profession:'craftsman', gold:15, prestige:5, piety:0,
      intro:'You are {name}, a craftsman of {province}. Baldwin holds the city, the crusaders’ partition is unfinished, and Greek courts gather beyond the walls. Your workshop must find a living under whichever authority prevails.' }
  ];

  /* Released rules apply by default: hidden candidates stay withheld and
     ordinary beginnings require their earned station. Review sessions may
     explicitly preset this switch to true before the data scripts run. */
  if (FBDATA.reviewOpenStarts === undefined) FBDATA.reviewOpenStarts = false;

  /* Curated one-click lives, one per headline date in date order. Each begins
     at the lowest station that date offers, in the place its bookmark is
     about: a colonus at Ravenna, a Medinan farming household, a serf at
     Charlemagne's Aachen, Osric at Barcelona, a serf at Lewes in the Sussex
     county where the Normans land, and a serf in the Hungarian royal
     heartland. Each names an exact physical settlement site, which the start
     screen resolves to that bookmark's stable slot and proper name. The site
     must be visible when the campaign begins: a county shows only its first
     settlements at its starting development, so a later site such as
     Hastings in Lewes would be clamped to another one. Names are generated-person proper
     names; every other label resolves from the selected bookmark's live data,
     or from its manifest preview while that date is not yet loaded. */
  FBDATA.quickStarts = [
    { id:'flavia_476', scenarioId:'colonus_476', familyPreset:'standard', bookmarkId:'476', provinceId:'ravenna',
      settlementSite:'ravenna_476',
      culture:'roman', religion:'nicene', sex:'f', characterName:'Flavia' },
    { id:'zayd_634', scenarioId:'medina_household_634', familyPreset:'established', bookmarkId:'634', provinceId:'medina',
      settlementSite:'medina_493',
      culture:'arabic', religion:'early_islam_634', sex:'m', characterName:'Zayd' },
    { id:'bertrada_800', scenarioId:'serf', familyPreset:'standard', bookmarkId:'800', provinceId:'aachen',
      settlementSite:'aachen',
      culture:'frankish', religion:'catholic', sex:'f', characterName:'Bertrada' },
    { id:'osric_867', firstDeedTip:'💡 You are Osric, a {term:serf} in Barcelona. Try Go into town as your first deed: pick a settlement and what to do there, then press Play to see what happens next.', scenarioId:'serf', familyPreset:'standard', bookmarkId:'867', provinceId:'barcelona',
      settlementSite:'barcelona',
      culture:'iberian', religion:'catholic', sex:'m', characterName:'Osric',
      portraitProfile:'osric' },
    { id:'wulfric_1066', scenarioId:'serf', familyPreset:'standard', bookmarkId:'1066', provinceId:'lewes',
      settlementSite:'lewes_head',
      culture:'english', religion:'catholic', sex:'m', characterName:'Wulfric' },
    { id:'ilona_1241', scenarioId:'serf', familyPreset:'standard', bookmarkId:'1241', provinceId:'szekesfehervar',
      settlementSite:'szekesfehervar',
      culture:'magyar', religion:'catholic', sex:'f', characterName:'Ilona' }
  ];

  /* Authored visual identities change no campaign stats or random draws. */
  FBDATA.portraitProfiles = {
    osric:{
      identity:'osric', hairColor:'black', eyeColor:'brown', pigment:1.05,
      faceWidth:.96, jaw:.94, chin:1.03, cheek:.48,
      eyeSize:.97, eyeSpacing:.98, browWeight:.9,
      noseW:.98, noseLen:1.08, mouthW:.96, lipFull:.9,
      yaw:0, bgHue:164, bareheadedSerf:true,
      appearance:{ hairStyle:'longLoose', beardKind:'full', beardCut:'natural' }
    }
  };

  /* `standard` is the historical no-extra-draw family. Its zero age means
     FBDATA.balance.startAge; every other preset authors an exact adult age. */
  FBDATA.familyPresets = [
    { id:'standard', name:'Youth',
      diff:'age 16 · the whole road ahead',
      desc:'Unmarried. Your parents and siblings are beside you.',
      age:0 },
    { id:'established', name:'Established',
      diff:'age 30 · a head start, fewer years left',
      desc:'Married, with young children in the cradle.',
      age:30, spouseAge:[-4, 4], children:[1, 2], eldestMin:1 },
    { id:'elder', name:'Elder',
      diff:'age 48 · an adult heir, little time left',
      desc:'Married, with grown children ready to inherit.',
      age:48, spouseAge:[-4, 4], children:[2, 3], eldestMin:16 }
  ];
})();
