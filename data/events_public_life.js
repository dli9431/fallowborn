/* Public life. Events here use the life packs declared in
   data/events_household_life.js. Keep every event a literal object inside the
   one push below: the language catalog reads this source without running it.
   A later-start sibling that repeats an event's text is copied below the push. */
(function () {
  'use strict';
  FBDATA.eventChances = FBDATA.eventChances || {};
  FBDATA.eventChances.later_office_answer = {base:0.4,min:0.1,max:0.9,steps:[{kind:'skill',id:'ste',factor:0.04}]};
  FBDATA.eventChances.public_speech = {base:0.35,min:0.1,max:0.9,steps:[{kind:'skill',id:'dip',factor:0.04}]};
  FBDATA.eventChances.quiet_gift = {base:0.3,min:0.1,max:0.8,steps:[{kind:'skill',id:'int',factor:0.04}]};
  FBDATA.eventChances.camp_tracking = {base:0.35,min:0.1,max:0.9,steps:[{kind:'skill',id:'mar',factor:0.04}]};
  FBDATA.events = FBDATA.events || [];
  var firstEvent = FBDATA.events.length;
  FBDATA.events.push(
    /* Civil office in later courts that appoint public officers. The
       civil_office reader names county commissions, not military commands. */
    {
      id:'later_office_private_seal', pack:'later_life',
      title:'A private matter under seal',
      text:'Your friend {friend} has a boundary quarrel and asks for a letter under the seal of your office. The seal was given to you for public business in this {term:county}.',
      trigger:{minAge:16, systems:['public_offices'], state:[
        {reader:'civil_office',args:{status:'active'}}]},
      participants:[{slot:'friend',source:'role',role:'friend',required:true}],
      participantCards:['friend'], weight:3, cooldown:8,
      options:[
        {label:'Write the letter under seal.',
          desc:'Your friend is grateful. People who hear of it think less of your office.',
          effects:{standingCharacter:{participant:'friend',amt:8},prestige:-3}},
        {label:'Help on your own time, without the seal.',
          desc:'Spend your strength on the quarrel and keep the office out of it.',
          effects:{health:-1,standingCharacter:{participant:'friend',amt:4}}},
        {label:'Refuse to take any part.',
          desc:'Be known for keeping the seal apart, and disappoint your friend.',
          effects:{prestige:2,standingCharacter:{participant:'friend',amt:-6}}}
      ]
    },
    {
      id:'later_office_assessment_hearing', pack:'later_life',
      title:'The household on the list',
      text:'{witness} comes to your door. The tax assessment names a field that the household says it no longer works, and the collection is already being prepared.',
      trigger:{minAge:16, systems:['public_offices'], state:[
        {reader:'civil_office',args:{status:'active'}}]},
      participants:[{slot:'witness',source:'local_witness',required:true}],
      participantCards:['witness'], weight:3, cooldown:8,
      options:[
        {label:'Walk the field and correct the record.',
          desc:'A tiring day teaches you the account and earns the household’s trust.',
          effects:{health:-1,skills:{ste:1},standingCharacter:{participant:'witness',amt:6}}},
        {label:'Pay the disputed share yourself.',
          desc:'Settle the matter from your own purse and leave the record for later.',
          require:{goldMin:6},
          effects:{gold:-6,prestige:2,standingCharacter:{participant:'witness',amt:4}}},
        {label:'Hold to the written assessment.',
          desc:'Keep the collection on time and lose the household’s goodwill.',
          effects:{prestige:1,standingCharacter:{participant:'witness',amt:-6}}}
      ]
    },
    {
      id:'later_office_collection_share', pack:'later_life',
      title:'Before the receipts go',
      text:'The receipts of your {term:county} will soon be due. A governing commission may send the court its full share or keep part back, and whatever is kept stays written as owed.',
      trigger:{minAge:16, systems:['public_offices'], state:[
        {reader:'civil_office',args:{status:'active'}},
        {reader:'public_office_arrears',args:{},not:true}]},
      participants:[{slot:'official',source:'context',required:true}],
      participantCards:['official'], weight:3, cooldown:8,
      options:[
        {label:'Check the figures yourself.',
          desc:'Long work over the accounts improves your stewardship.',
          effects:{health:-1,skills:{ste:1}}},
        {label:'Review sending the full share.',
          desc:'Set the commission to send its court everything due. Only a governing commission can change this.',
          review:{type:'office_dues',args:{action:'remit',remittance:1},refusalOption:3}},
        {label:'Review keeping back a quarter.',
          desc:'Keep part of later collections and carry the same sum as arrears. Only a governing commission can change this.',
          review:{type:'office_dues',args:{action:'remit',remittance:0.75},refusalOption:3}},
        {label:'Leave the decision open.',
          desc:'Spend nothing and keep the present terms.',
          effects:{}}
      ]
    },
    {
      id:'later_office_arrears_short', pack:'later_life',
      title:'More owed than held',
      text:'The public account of your office shows more owing than your purse holds. Your friend {friend} sits down with the receipts. Talking over them will not cancel the debt.',
      trigger:{minAge:16, systems:['public_offices'], state:[
        {reader:'public_office_arrears',args:{shortfall:true}}]},
      participants:[{slot:'friend',source:'role',role:'friend',required:true}],
      participantCards:['friend'], weight:3, cooldown:8,
      options:[
        {label:'Work through every receipt.',
          desc:'Spend your strength learning exactly how the sum arose.',
          effects:{health:-1,skills:{ste:1},standingCharacter:{participant:'friend',amt:3}}},
        {label:'Ask your friend for coin.',
          desc:'Fill your purse a little and use up much goodwill. The public debt stays until it is paid.',
          effects:{gold:10,standingCharacter:{participant:'friend',amt:-10}}},
        {label:'Put the receipts away.',
          desc:'Save your strength. Word of the unpaid account costs you prestige.',
          effects:{prestige:-3}}
      ]
    },
    {
      id:'later_office_arrears_in_hand', pack:'later_life',
      title:'The sum is in the house',
      text:'Your office still owes its court, and your purse can cover the whole sum. Your friend {friend} asks why the coin is still in your house.',
      trigger:{minAge:16, systems:['public_offices'], state:[
        {reader:'public_office_arrears',args:{shortfall:false}}]},
      participants:[{slot:'friend',source:'role',role:'friend',required:true},
        {slot:'official',source:'context',required:true}],
      participantCards:['friend','official'], weight:3, cooldown:8,
      options:[
        {label:'Review repayment.',
          desc:'See the exact arrears and who receives them before paying. Cancelling spends nothing.',
          review:{type:'office_dues',args:{action:'repay'},refusalOption:3}},
        {label:'Spend on a table for your supporters.',
          desc:'Gain prestige with coin that could have cleared the account.',
          require:{goldMin:8},
          effects:{gold:-8,prestige:4}},
        {label:'Say it is none of their concern.',
          desc:'Keep your coin where it is and strain the friendship.',
          effects:{standingCharacter:{participant:'friend',amt:-5}}},
        {label:'Leave the decision open.',
          desc:'Spend nothing and leave the debt as it stands.',
          effects:{}}
      ]
    },
    {
      id:'later_office_seal_questioned', pack:'later_life',
      title:'A seal in question',
      text:'Your commission is contested, and its seal carries no weight until the court settles the matter. Your friend {friend} asks what you mean to do while you wait.',
      trigger:{minAge:16, systems:['public_offices'], state:[
        {reader:'civil_office',args:{status:'contested'}}]},
      participants:[{slot:'friend',source:'role',role:'friend',required:true}],
      participantCards:['friend'], weight:3, cooldown:8,
      options:[
        {label:'Put your accounts in order.',
          desc:'Prepare for questions at the cost of long nights.',
          effects:{health:-1,skills:{ste:1}}},
        {label:'Entertain people who have the court’s ear.',
          desc:'Spend coin to be remembered well. It does not restore the commission.',
          require:{goldMin:8},
          effects:{gold:-8,prestige:3,skills:{dip:1}}},
        {label:'Withdraw to your household.',
          desc:'Rest, and let your standing and the friendship fade.',
          effects:{health:1,prestige:-2,standingCharacter:{participant:'friend',amt:-4}}}
      ]
    },
    {
      id:'later_office_seal_ended', pack:'later_life',
      title:'After the commission',
      text:'Your commission has ended, yet your friend {friend} still brings you a petition as though your seal could answer it. The powers of the office did not stay with your household.',
      trigger:{minAge:16, systems:['public_offices'], state:[
        {reader:'civil_office',args:{status:'ended'}},
        {reader:'civil_office',args:{status:'none'}}]},
      participants:[{slot:'friend',source:'role',role:'friend',required:true},
        {slot:'official',source:'context',required:true}],
      participantCards:['friend','official'], weight:3, cooldown:8,
      options:[
        {label:'Say plainly that you can no longer act.',
          desc:'Give up the appearance of power and keep your friend’s trust.',
          effects:{prestige:-1,standingCharacter:{participant:'friend',amt:5}}},
        {label:'Take the petition and promise nothing.',
          desc:'Look important a while longer and lose trust when nothing follows.',
          effects:{prestige:2,standingCharacter:{participant:'friend',amt:-6}}},
        {label:'Review a fresh application.',
          desc:'A new appointment must meet the current court’s qualifications, vacancy and payment terms.',
          review:{type:'office_petition',args:{},refusalOption:3}},
        {label:'Leave the decision open.',
          desc:'Spend nothing and make no application.',
          effects:{}}
      ]
    },
    {
      id:'later_office_next_reign', pack:'later_life',
      title:'Talk of the next reign',
      text:'Officials are talking about who should rule next, and the talk names {official}. Your friend {friend} reminds you that a commission is not a claim to rule.',
      trigger:{minAge:16, systems:['public_offices'], state:[
        {reader:'civil_office',args:{status:'active'}},
        {reader:'legitimacy_band',args:{band:'none'}},
        {reader:'royal_recognition',args:{status:'active'},not:true}]},
      participants:[{slot:'friend',source:'role',role:'friend',required:true},
        {slot:'official',source:'context',required:true}],
      participantCards:['friend','official'], weight:3, cooldown:8,
      options:[
        {label:'Listen and give no opinion.',
          desc:'Learn who stands where. Your friend wanted a franker answer.',
          effects:{skills:{dip:1},standingCharacter:{participant:'friend',amt:-3}}},
        {label:'Speak freely over the cups.',
          desc:'Please your friend. Careless talk costs an officer some credit.',
          effects:{prestige:-2,standingCharacter:{participant:'friend',amt:6}}},
        {label:'Review your own recognition.',
          desc:'Only an office with a voice in the succession can support an eligible person. Cancelling spends nothing.',
          review:{type:'office_recognition',args:{action:'recognize',participant:'official'},refusalOption:3}},
        {label:'Leave the decision open.',
          desc:'Spend nothing and declare no support.',
          effects:{}}
      ]
    },
    {
      id:'later_office_muster_names', pack:'later_life',
      title:'Names for the army register',
      text:'A list of men due for service reaches your office. {witness} says that one name on it has gone away, and your friend {friend} asks you to strike a kinsman too.',
      trigger:{minAge:16, systems:['public_offices'], state:[
        {reader:'civil_office',args:{status:'active'}}]},
      participants:[{slot:'friend',source:'role',role:'friend',required:true},
        {slot:'witness',source:'local_witness',required:true}],
      participantCards:['friend','witness'], weight:3, cooldown:8,
      options:[
        {label:'Check every name yourself.',
          desc:'Correct the list at the cost of your strength. The kinsman stays on it.',
          effects:{health:-1,standingCharacter:{participant:'witness',amt:5}}},
        {label:'Strike the kinsman’s name.',
          desc:'Oblige your friend. The people who must make up the number will remember.',
          effects:{standingCharacter:{participant:'friend',amt:6},popularOpinion:-3}},
        {label:'Send the list on as it came.',
          desc:'Spare yourself the work and disappoint the person who warned you.',
          effects:{standingCharacter:{participant:'witness',amt:-4}}}
      ]
    },
    {
      id:'later_office_rival_complaint', pack:'later_life',
      title:'A complaint for the court',
      text:'Your rival {rival} is gathering a complaint about the way you run your office. It has not been sent yet.',
      trigger:{minAge:16, systems:['public_offices'], state:[
        {reader:'civil_office',args:{status:'active'}}]},
      participants:[{slot:'rival',source:'role',role:'rival',required:true}],
      participantCards:['rival'], weight:3, cooldown:8,
      options:[
        {label:'Answer it point by point.',
          desc:'Good accounts may silence the charge. Weak ones make it louder.',
          chance:'later_office_answer',
          success:{text:'Your figures hold, and people repeat your answer.',effects:{prestige:5,skills:{ste:1}}},
          failure:{text:'Your figures do not agree, and your rival makes much of it.',effects:{prestige:-5}}},
        {label:'Offer a gift to end the quarrel.',
          desc:'Pay to cool your rival’s anger before the complaint goes further.',
          require:{goldMin:8},
          effects:{gold:-8,standingCharacter:{participant:'rival',amt:8}}},
        {label:'Treat the complaint with open scorn.',
          desc:'Look unafraid and deepen the quarrel.',
          effects:{prestige:2,standingCharacter:{participant:'rival',amt:-6}}}
      ]
    },
    /* Rural communities that govern themselves through an assembly. The
       civic_constituency reader asks about the community holding the county. */
    {
      id:'late_assembly_open_hearing', pack:'late_life',
      title:'Heard in the open',
      text:'The households have gathered to hear a quarrel. {witness} says that a neighbor moved a boundary mark, and the neighbor denies it. You know that field, and people turn to you.',
      trigger:{minAge:16, stationFlags:['isFree'], state:[
        {reader:'civic_constituency',args:{kind:'assembly',status:'present'}}]},
      participants:[{slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['witness'], weight:3, cooldown:8,
      options:[
        {label:'Back the complaint.',
          desc:'Earn thanks from one side. The other household has friends too.',
          effects:{standingCharacter:{participant:'witness',amt:8},popularOpinion:-2}},
        {label:'Offer to walk the line with them both.',
          desc:'Patient talk may settle it, or leave you looking foolish.',
          chance:'public_speech',
          success:{text:'You find a line that both households can accept.',effects:{prestige:4,popularOpinion:2}},
          failure:{text:'Neither side gives way, and the meeting breaks up.',effects:{prestige:-2}}},
        {label:'Say that it is not your quarrel.',
          desc:'Risk nothing in front of the others and disappoint the person who looked to you.',
          effects:{standingCharacter:{participant:'witness',amt:-5}}}
      ]
    },
    {
      id:'late_assembly_night_watch', pack:'late_life',
      title:'Who keeps the watch',
      text:'Strangers have been seen on the paths at night. The households agree that every home should take a turn on watch, and they ask what yours will do.',
      trigger:{minAge:16, stationFlags:['isFree'], state:[
        {reader:'civic_constituency',args:{kind:'assembly',status:'present'}}]},
      weight:3, cooldown:8,
      options:[
        {label:'Take the turn yourself.',
          desc:'Cold nights wear you down, but you learn the ground and your neighbors notice.',
          effects:{health:-1,skills:{mar:1},popularOpinion:2}},
        {label:'Pay a neighbor to stand in.',
          desc:'Keep your sleep and meet your share from your own purse.',
          require:{goldMin:4},
          effects:{gold:-4}},
        {label:'Say that your home cannot spare anyone.',
          desc:'Give up nothing tonight. The others will remember who did not come.',
          effects:{popularOpinion:-3}}
      ]
    },
    {
      id:'late_assembly_speaker', pack:'late_life',
      title:'Someone to speak for them',
      text:'The households are choosing who will speak for them. {witness} hopes to be named and asks for your support. Others wonder whether you would do it.',
      trigger:{minAge:16, stationFlags:['isFree'], state:[
        {reader:'civic_constituency',args:{kind:'assembly',status:'nomination'}}]},
      participants:[{slot:'principal',source:'context',required:true},
        {slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['principal','witness'], weight:3, cooldown:8,
      options:[
        {label:'Give your support.',
          desc:'Earn thanks, and annoy those who want someone else. The households still make the choice.',
          effects:{standingCharacter:{participant:'witness',amt:8},popularOpinion:-2}},
        {label:'Review standing yourself.',
          desc:'See what a nomination costs before you decide. It does not give you the office, and canceling spends nothing.',
          review:{type:'assembly_mandate',args:{action:'nominate'},refusalOption:2}},
        {label:'Leave the decision open.',
          desc:'Spend nothing and support no one.',
          effects:{}}
      ]
    },
    {
      id:'late_assembly_common_share', pack:'late_life',
      title:'A share left unpaid',
      text:'Each household gives a share to the common store. After a bad season {witness} has brought less than was agreed, and the meeting falls quiet.',
      trigger:{minAge:16, stationFlags:['isFree'], state:[
        {reader:'civic_constituency',args:{kind:'assembly',status:'present'}}]},
      participants:[{slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['witness'], weight:3, cooldown:8,
      options:[
        {label:'Make up the missing share.',
          desc:'Pay from your own purse and earn lasting thanks.',
          require:{goldMin:5},
          effects:{gold:-5,standingCharacter:{participant:'witness',amt:8}}},
        {label:'Ask the others to let it pass.',
          desc:'Good words may win them over. If they refuse, you lose face.',
          chance:'public_speech',
          success:{text:'They agree to wait until next season.',effects:{popularOpinion:1,standingCharacter:{participant:'witness',amt:6}}},
          failure:{text:'They answer that a rule kept for some must be kept for all.',effects:{prestige:-3}}},
        {label:'Say that everyone must bring the same.',
          desc:'Be known for holding to the rule and make the shortage harder to bear.',
          effects:{prestige:2,standingCharacter:{participant:'witness',amt:-8}}}
      ]
    },
    {
      id:'late_assembly_outside_gift', pack:'late_life',
      title:'A gift before the meeting',
      text:'You speak for the households. Before they meet, an outside lord’s envoy brings you a gift and asks you to argue for closer ties. Nothing you promise can bind them without their agreement.',
      trigger:{minAge:16, stationFlags:['isFree'], state:[
        {reader:'civic_constituency',args:{kind:'assembly',status:'incumbent'}}]},
      weight:3, cooldown:8,
      options:[
        {label:'Hand the gift over in front of everyone.',
          desc:'Give up the gift and be trusted for it.',
          effects:{prestige:2,popularOpinion:4}},
        {label:'Keep it and say nothing.',
          desc:'Enrich your household. If it is found out, your name suffers.',
          chance:'quiet_gift',
          success:{text:'No one hears of the gift.',effects:{gold:10}},
          failure:{text:'The envoy was seen at your door, and the story spreads.',effects:{gold:10,prestige:-5,popularOpinion:-6}}},
        {label:'Refuse the gift and feed the envoy well.',
          desc:'Spend your own money to keep the peace, and learn what the lord wants.',
          require:{goldMin:6},
          effects:{gold:-6,prestige:2,skills:{dip:1}}}
      ]
    },
    /* Late antique cities, for a household with a seat on the local council. */
    {
      id:'late_city_tax_short', pack:'late_life',
      title:'The city’s tax is short',
      text:'The {term:council} answers for part of the city’s tax, and this year the count is short. The members look at one another and ask who will make up the difference.',
      trigger:{minAge:16, flags:['councilman'], yearMax:550, state:[
        {reader:'sovereign_government',args:{formId:'roman_civic'}}]},
      weight:3, cooldown:8,
      options:[
        {label:'Pay a large share yourself.',
          desc:'Spend heavily and be thanked across the city.',
          require:{goldMin:10},
          effects:{gold:-10,prestige:3,popularOpinion:4}},
        {label:'Press the farms that still owe.',
          desc:'Please the other members and anger people who have little left.',
          effects:{prestige:2,popularOpinion:-6}},
        {label:'Ask a powerful patron to shield you.',
          desc:'Escape your share. Everyone will know that you hid behind someone else.',
          effects:{prestige:-5}}
      ]
    },
    {
      id:'late_city_wall_gap', pack:'late_life',
      title:'A gap in the wall',
      text:'Part of the town wall has fallen, and the {term:council} has little money for stone. The gap must be repaired or guarded.',
      trigger:{minAge:16, flags:['councilman'],
        government:{territory:['fixed'],council:['royal_council','appointed_council']}},
      weight:3, cooldown:8,
      options:[
        {label:'Pay for stone and masons.',
          desc:'Spend heavily and have your name remembered with the repair.',
          require:{goldMin:10},
          effects:{gold:-10,prestige:5,popularOpinion:3}},
        {label:'Stand guard there with your neighbors.',
          desc:'Long nights cost you strength and teach you to hold a post.',
          effects:{health:-1,skills:{mar:1},popularOpinion:2}},
        {label:'Call every household out to carry stone.',
          desc:'Look decisive at no cost to yourself. Tired people will blame you.',
          effects:{prestige:2,popularOpinion:-4}}
      ]
    },
    {
      id:'late_city_soldiers_lodged', pack:'late_life',
      title:'Soldiers on the road',
      text:'An officer of the ruler is coming with armed men, and they will want food and lodging in the town. The {term:council} sends you out to talk first.',
      trigger:{minAge:16, flags:['councilman'], state:[
        {reader:'sovereign_government',args:{formId:'regnum'}}]},
      weight:3, cooldown:8,
      options:[
        {label:'Bargain over how much the town must give.',
          desc:'Good words may spare many homes. Failure will be remembered as yours.',
          chance:'public_speech',
          success:{text:'The officer agrees to take fewer rooms and less grain.',effects:{prestige:4,popularOpinion:4}},
          failure:{text:'The officer will not be moved, and the town pays in full.',effects:{prestige:-3,popularOpinion:-2}}},
        {label:'Pay the officer to camp outside.',
          desc:'Spend your own money and keep soldiers out of people’s homes.',
          require:{goldMin:8},
          effects:{gold:-8,popularOpinion:5}},
        {label:'Offer whatever the officer asks.',
          desc:'Look useful to the court while other households carry the cost.',
          effects:{prestige:3,popularOpinion:-5}}
      ]
    },
    /* Later towns under a territorial lord, for a household with a seat on
       the local council. The bargains belong to the years after 1200. */
    {
      id:'later_town_yearly_sum', pack:'later_life',
      title:'One sum for the lord',
      text:'The lord’s officer offers a bargain. The town may pay one agreed sum each year and collect the market tolls itself. The {term:council} asks what you think.',
      trigger:{minAge:16, flags:['councilman'], yearMin:1200, state:[
        {reader:'sovereign_government',args:{formId:'territorial'}}]},
      weight:3, cooldown:8,
      options:[
        {label:'Pledge your own money to the bargain.',
          desc:'Spend heavily so that the town can agree at once.',
          require:{goldMin:10},
          effects:{gold:-10,prestige:4,popularOpinion:5}},
        {label:'Hold out for a lower sum.',
          desc:'Good words may win better terms. If the officer walks away, you will be blamed.',
          chance:'public_speech',
          success:{text:'The officer comes down, and the town remembers who spoke.',effects:{prestige:6,popularOpinion:2}},
          failure:{text:'The officer leaves, and the lord keeps the tolls.',effects:{prestige:-3,popularOpinion:-2}}},
        {label:'Advise the town to leave things as they are.',
          desc:'Risk no money and disappoint the traders who hoped for a change.',
          effects:{popularOpinion:-3}}
      ]
    },
    {
      id:'later_town_watch_roll', pack:'later_life',
      title:'The roll of the watch',
      text:'The {term:council} must fill the night watch. {witness} says that the same poor households are called every time, while richer ones send excuses.',
      trigger:{minAge:16, flags:['councilman'], yearMin:1200, state:[
        {reader:'sovereign_government',args:{formId:'territorial'}}]},
      participants:[{slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['witness'], weight:3, cooldown:8,
      options:[
        {label:'Put your own name on the roll.',
          desc:'Lose sleep and strength, and shame others into taking a turn.',
          effects:{health:-1,popularOpinion:3,standingCharacter:{participant:'witness',amt:5}}},
        {label:'Pay for two hired watchmen.',
          desc:'Ease the burden with your own money.',
          require:{goldMin:6},
          effects:{gold:-6,prestige:2,standingCharacter:{participant:'witness',amt:3}}},
        {label:'Leave the roll as it is.',
          desc:'Keep the richer households content and lose the goodwill of those who serve.',
          effects:{prestige:1,standingCharacter:{participant:'witness',amt:-6}}}
      ]
    },
    {
      id:'later_town_speaker', pack:'later_life',
      title:'A voice before the lord',
      text:'The {term:council} must choose someone to speak for the town before its lord. {witness} wants the task and asks you to say a good word.',
      trigger:{minAge:16, flags:['councilman'], yearMin:1200, state:[
        {reader:'sovereign_government',args:{formId:'territorial'}}]},
      participants:[{slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['witness'], weight:3, cooldown:8,
      options:[
        {label:'Say the good word.',
          desc:'Earn thanks. Some members wanted a more experienced voice.',
          effects:{prestige:-2,standingCharacter:{participant:'witness',amt:8}}},
        {label:'Offer to go yourself.',
          desc:'Compete for the task. You may win respect or be passed over.',
          chance:'public_speech',
          success:{text:'You are chosen, and the lord hears you out.',effects:{prestige:6,skills:{dip:1},standingCharacter:{participant:'witness',amt:-4}}},
          failure:{text:'The members thank you and choose someone else.',effects:{prestige:-3,standingCharacter:{participant:'witness',amt:-4}}}},
        {label:'Back the oldest member.',
          desc:'Please the bench and disappoint the person who asked.',
          effects:{prestige:2,standingCharacter:{participant:'witness',amt:-5}}}
      ]
    },
    /* Cities that govern themselves through a civic constitution. */
    {
      id:'later_civic_open_hearing', pack:'later_life',
      title:'Heard before the city',
      text:'A complaint is read out where anyone may listen. {witness} says that a neighbor’s new wall blocks a shared path, and asks you to tell the hearing what you have seen.',
      trigger:{minAge:16, stationFlags:['isFree'], state:[
        {reader:'civic_constituency',args:{kind:'civic',status:'present'}}]},
      participants:[{slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['witness'], weight:3, cooldown:8,
      options:[
        {label:'Tell the hearing what you saw.',
          desc:'Earn thanks from one side. The neighbor has friends who will remember.',
          effects:{popularOpinion:-2,standingCharacter:{participant:'witness',amt:7}}},
        {label:'Try to settle it before a ruling.',
          desc:'Good words may spare both sides a judgment, or waste everyone’s time.',
          chance:'public_speech',
          success:{text:'The neighbor agrees to leave a way through.',effects:{prestige:4,standingCharacter:{participant:'witness',amt:4}}},
          failure:{text:'Nothing is agreed, and the hearing goes on without you.',effects:{prestige:-2}}},
        {label:'Say that you saw nothing.',
          desc:'Stay out of the case and lose the trust of the person who asked.',
          effects:{standingCharacter:{participant:'witness',amt:-6}}}
      ]
    },
    {
      id:'later_civic_open_office', pack:'later_life',
      title:'Names for an open office',
      text:'A public office of the city stands open, and names are being passed from table to table. Yours could be one of them.',
      trigger:{minAge:16, stationFlags:['isFree'], state:[
        {reader:'civic_constituency',args:{kind:'civic',status:'nomination'}}]},
      participants:[{slot:'principal',source:'context',required:true}],
      participantCards:['principal'], weight:3, cooldown:8,
      options:[
        {label:'Host a supper for another name.',
          desc:'Spend money to be seen among the supporters. It casts no vote.',
          require:{goldMin:6},
          effects:{gold:-6,prestige:3,skills:{dip:1}}},
        {label:'Review your own nomination.',
          desc:'See what a nomination costs before you decide. It does not give you the office, and canceling spends nothing.',
          review:{type:'civic_office',args:{action:'nominate'},refusalOption:2}},
        {label:'Leave the decision open.',
          desc:'Spend nothing and support no one.',
          effects:{}}
      ]
    },
    /* Patrons and clients under governments that hold their counties directly,
       through public officers or through provincial interests, so no sworn
       tenure stands between a household and its ruler. First the household
       that looks to a great house for help. */
    {
      id:'late_patron_favor', pack:'late_life',
      title:'A word on your behalf',
      text:'Your household has a claim waiting to be heard, and nobody has called your name. People say that one word from a great house would move it. A servant there offers to take you in.',
      trigger:{minAge:16, stationFlags:['isFreeUnlanded'],
        government:{holders:['direct','public_offices','mixed_provincial']}},
      weight:3, cooldown:8,
      options:[
        {label:'Bring a gift and ask for help.',
          desc:'Spend money and be known as a household with strong friends.',
          require:{goldMin:6},
          effects:{gold:-6,prestige:4}},
        {label:'Offer your work in return.',
          desc:'Give the great house your strength and learn how it deals with people.',
          effects:{health:-1,skills:{dip:1}}},
        {label:'Go alone and speak for yourself.',
          desc:'Good words may win the claim. If you are turned away, people will hear of it.',
          chance:'public_speech',
          success:{text:'You are heard at last, and the claim is settled in your favor.',effects:{gold:5,prestige:3}},
          failure:{text:'You wait all day and go home unheard.',effects:{prestige:-3}}}
      ]
    },
    {
      id:'late_patron_company', pack:'late_life',
      title:'Come and stand with us',
      text:'A great house that has helped yours must answer a complaint before a judge. It wants to arrive with a crowd of friends and asks you to be one of them.',
      trigger:{minAge:16, stationFlags:['isFreeUnlanded'],
        government:{holders:['direct','public_offices','mixed_provincial']}},
      weight:3, cooldown:8,
      options:[
        {label:'Go and stand with them.',
          desc:'Spend your strength and be counted as a loyal friend. The other side will see you too.',
          effects:{health:-1,prestige:5,popularOpinion:-2}},
        {label:'Send food for the journey.',
          desc:'Pay to help without taking a side in public.',
          require:{goldMin:4},
          effects:{gold:-4,prestige:1}},
        {label:'Say that you cannot come.',
          desc:'Please the neighbors who complained, and look ungrateful to the great house.',
          effects:{prestige:-4,popularOpinion:2}}
      ]
    },
    {
      id:'late_patron_share', pack:'late_life',
      title:'Guests at the great house',
      text:'The ruler’s officers are coming to stay with the great house that protects yours. It asks every household that looks to it for a share of the cost.',
      trigger:{minAge:16, stationFlags:['isFreeUnlanded'],
        government:{holders:['direct','public_offices','mixed_provincial']}},
      weight:3, cooldown:8,
      options:[
        {label:'Give all that is asked.',
          desc:'Pay in full and be remembered for it.',
          require:{goldMin:8},
          effects:{gold:-8,prestige:5}},
        {label:'Give a little and explain.',
          desc:'Good words may cover a small gift, or make it look smaller.',
          require:{goldMin:3},
          chance:'public_speech',
          success:{text:'They thank you and ask for nothing more.',effects:{gold:-3,prestige:2}},
          failure:{text:'They take it and tell others how little it was.',effects:{gold:-3,prestige:-3}}},
        {label:'Ask your neighbors to refuse with you.',
          desc:'Keep your money and stand with the others. The great house will remember who began it.',
          effects:{prestige:-5,popularOpinion:3}}
      ]
    },
    /* The notable household that others look to for help. */
    {
      id:'late_patron_follower_offer', pack:'late_life',
      title:'A better offer',
      text:'A follower who eats at your table and rides a horse lent by your house says that another house has promised more. The follower waits to hear what you will do.',
      trigger:{minAge:16, stationFlags:['isGentle','isFreeUnlanded'],
        government:{holders:['direct','public_offices','mixed_provincial']}},
      weight:3, cooldown:8,
      options:[
        {label:'Promise more than the other house.',
          desc:'Spend money to keep the follower, and look like a house worth serving.',
          require:{goldMin:8},
          effects:{gold:-8,prestige:4}},
        {label:'Let the follower go and ask for the horse.',
          desc:'The horse is yours. The follower may still refuse you in front of everyone.',
          chance:'public_speech',
          success:{text:'The horse is led back to your stable, and you part in peace.',effects:{gold:4,prestige:2}},
          failure:{text:'The follower rides away on it, and your household sees it happen.',effects:{prestige:-5}}},
        {label:'Make the horse a parting gift.',
          desc:'Lose some standing among the great houses and be liked for your open hand.',
          effects:{prestige:-2,popularOpinion:3}}
      ]
    },
    {
      id:'late_patron_follower_debt', pack:'late_life',
      title:'The collectors want more',
      text:'{witness} has long looked to your house for help. Now the collectors are asking for more than that household has, and {witness} begs you to step in.',
      trigger:{minAge:16, stationFlags:['isGentle','isFreeUnlanded'],
        government:{holders:['direct','public_offices','mixed_provincial']}},
      participants:[{slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['witness'], weight:3, cooldown:8,
      options:[
        {label:'Pay what is owed.',
          desc:'Spend your own money and earn lasting thanks.',
          require:{goldMin:8},
          effects:{gold:-8,prestige:2,standingCharacter:{participant:'witness',amt:10}}},
        {label:'Talk to the collectors.',
          desc:'Good words may win more time. Failure will show how little your name is worth to them.',
          chance:'public_speech',
          success:{text:'They agree to wait until the next harvest.',effects:{prestige:3,standingCharacter:{participant:'witness',amt:6}}},
          failure:{text:'They will not wait, and they laugh about your visit.',effects:{prestige:-4}}},
        {label:'Settle it in return for a field.',
          desc:'Come out richer. The household loses its land, and people will call it greed.',
          effects:{gold:6,popularOpinion:-4,standingCharacter:{participant:'witness',amt:-8}}}
      ]
    },
    {
      id:'late_patron_follower_quarrel', pack:'late_life',
      title:'Two who look to you',
      text:'{witness} and another neighbor both claim the same piece of pasture. Both look to your house for help, and each expects you to take their side.',
      trigger:{minAge:16, stationFlags:['isGentle','isFreeUnlanded'],
        government:{holders:['direct','public_offices','mixed_provincial']}},
      participants:[{slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['witness'], weight:3, cooldown:8,
      options:[
        {label:'Hear them both and give an answer.',
          desc:'A fair answer may satisfy both. A poor one will please nobody.',
          chance:'public_speech',
          success:{text:'Both accept your answer, and people say that your house is fair.',effects:{prestige:4,popularOpinion:2}},
          failure:{text:'Each of them thinks that you favored the other.',effects:{prestige:-2,standingCharacter:{participant:'witness',amt:-4}}}},
        {label:'Back the one who came to you first.',
          desc:'Keep one friend for certain. The other household will tell its side.',
          effects:{popularOpinion:-3,standingCharacter:{participant:'witness',amt:8}}},
        {label:'Pay for grazing somewhere else.',
          desc:'Spend your own money so that both can go home content.',
          require:{goldMin:6},
          effects:{gold:-6,popularOpinion:2,standingCharacter:{participant:'witness',amt:4}}}
      ]
    },
    /* Landed rulers beneath another ruler, and rulers with clients of their
       own. These ties rest on agreement and gifts, not on sworn service. */
    {
      id:'late_patron_host_call', pack:'late_life',
      title:'A call for armed men',
      text:'Envoys arrive from {liege}. Its ruler is at war and asks you for armed men and supplies.',
      trigger:{minAge:16, isVassal:true, liegeAtWar:true, stationFlags:['isLanded'], notFlags:['with_liege_host'],
        government:{holders:['direct','public_offices','mixed_provincial']}},
      weight:5, cooldown:6,
      options:[
        {label:'Bring them to the ruler yourself.',
          desc:'Spend money and strength on the road, and be seen to come in person.',
          require:{goldMin:6},
          effects:{gold:-6,health:-1,prestige:4,opinionLiege:10}},
        {label:'Send supplies and stay at home.',
          desc:'Pay more and risk nothing on the road.',
          require:{goldMin:12},
          effects:{gold:-12,opinionLiege:4}},
        {label:'Say that your own land needs them.',
          desc:'Please the people at home and anger the ruler who asked.',
          effects:{popularOpinion:3,opinionLiege:-12}}
      ]
    },
    {
      id:'late_patron_client_terms', pack:'late_life',
      title:'An envoy asks for lighter terms',
      text:'One of your {term:vassal.other} sends an envoy to you. The year has been hard, the envoy says, and your terms are heavy.',
      trigger:{minAge:16, isLiege:true, stationFlags:['rulesRealm'],
        government:{holders:['direct','public_offices','mixed_provincial']}},
      weight:5, cooldown:8,
      options:[
        {label:'Send gifts to ease the year.',
          desc:'Spend heavily to keep a useful friend.',
          require:{goldMin:12},
          effects:{gold:-12,prestige:2,custom:'vassal_favor'}},
        {label:'Hold to the terms and explain why.',
          desc:'Good words may win respect. Failure will leave bad feeling behind.',
          chance:'public_speech',
          success:{text:'The envoy carries your answer home, and the terms stand.',effects:{prestige:5}},
          failure:{text:'The envoy leaves before the meal is over.',effects:{prestige:-2,custom:'vassal_snub'}}},
        {label:'Offer a place of honor at your court.',
          desc:'Keep your money and lose some of your own dignity to raise someone else’s.',
          effects:{prestige:-6,custom:'vassal_favor'}}
      ]
    },
    /* A county commission and the great house that claims a share in it. */
    {
      id:'late_patron_office_return', pack:'late_life',
      title:'The favor behind the office',
      text:'A great house says that its good word won you your office. Its land is about to be counted for the tax, and it asks you to look away.',
      trigger:{minAge:16, government:{holders:['direct','public_offices','mixed_provincial']}, state:[
        {reader:'civil_office',args:{status:'active'}}]},
      weight:3, cooldown:8,
      options:[
        {label:'Look away.',
          desc:'Take the thanks of a powerful house. Other households will pay what it does not.',
          effects:{gold:5,prestige:3,popularOpinion:-6}},
        {label:'Count its land like any other.',
          desc:'Be trusted by ordinary households and lose a powerful friend.',
          effects:{prestige:-4,popularOpinion:4}},
        {label:'Return the favor with a gift instead.',
          desc:'Spend your own money and keep the count honest.',
          require:{goldMin:8},
          effects:{gold:-8,prestige:2,popularOpinion:1}}
      ]
    },
    /* Courts where great families recognize the ruler. */
    {
      id:'late_magnate_following', pack:'late_life',
      title:'Two great families',
      text:'Two great families are going to the royal court, and each wants to arrive with the larger following. Both have sent someone to your door.',
      trigger:{minAge:16, stationFlags:['isFreeUnlanded'], state:[
        {reader:'royal_recognition',args:{status:'active'}}]},
      weight:3, cooldown:8,
      options:[
        {label:'Go with the family that has helped you.',
          desc:'Spend your strength on the road and be known as a loyal friend.',
          effects:{health:-1,prestige:5}},
        {label:'Go with the family that pays.',
          desc:'Earn money. People will say that your friendship can be bought.',
          effects:{gold:8,prestige:-4}},
        {label:'Send both a gift and stay at home.',
          desc:'Pay to offend neither of them.',
          require:{goldMin:6},
          effects:{gold:-6,prestige:1}}
      ]
    },
    /* Roman civil government, where a notable’s letter opens doors. */
    {
      id:'late_roman_letter', pack:'late_life',
      title:'A letter of recommendation',
      text:'{witness} hopes to find work with a public officer and asks you for a letter. The officer will remember whose name is on it.',
      trigger:{minAge:16, stationFlags:['isGentle','isFreeUnlanded'], state:[
        {reader:'sovereign_government',args:{formId:'roman_civic'}}]},
      participants:[{slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['witness'], weight:3, cooldown:8,
      options:[
        {label:'Write it with warm praise.',
          desc:'Put your name behind someone else. It may be honored or ignored.',
          chance:'public_speech',
          success:{text:'The officer writes back with thanks, and the work is found.',effects:{prestige:4,standingCharacter:{participant:'witness',amt:10}}},
          failure:{text:'No answer comes, and others learn that your letter was ignored.',effects:{prestige:-4,standingCharacter:{participant:'witness',amt:2}}}},
        {label:'Send a gift along with the letter.',
          desc:'Spend money so that the letter is read kindly.',
          require:{goldMin:6},
          effects:{gold:-6,standingCharacter:{participant:'witness',amt:8}}},
        {label:'Keep your name for your own needs.',
          desc:'Risk nothing and disappoint the person who asked.',
          effects:{standingCharacter:{participant:'witness',amt:-6}}}
      ]
    },
    /* Craft and trade masters and the offices they vote for. These change Guild
       Standing and relationships only; the guild election rules still decide
       who holds office. */
    {
      id:'guild_office_canvass', pack:'medieval_life', systems:['guild_elections'],
      title:'Talk before the vote',
      text:'Talk in the {term:guild} has turned to who should hold office next. {neighbor} asks you to a supper where a few masters mean to settle on a name.',
      trigger:{minAge:16, career:{guildRankMin:'master'}},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:12,
      options:[
        {label:'Pay for the supper yourself.',
          desc:'Spend money and gain Guild Standing as a generous master.',
          require:{goldMin:6},
          effects:{gold:-6,guildStanding:5,standingCharacter:{participant:'neighbor',amt:4}}},
        {label:'Go and argue for your own choice.',
          desc:'Good words may raise your Guild Standing. Poor ones will lower it.',
          chance:'public_speech',
          success:{text:'They listen, and your words are repeated the next day.',effects:{guildStanding:7,skills:{dip:1}}},
          failure:{text:'The talk turns sour, and people remember that you started it.',effects:{guildStanding:-5,standingCharacter:{participant:'neighbor',amt:-4}}}},
        {label:'Spend the evening on your own work.',
          desc:'Earn a little and lose some Guild Standing while others settle the matter.',
          effects:{gold:3,guildStanding:-3,standingCharacter:{participant:'neighbor',amt:-3}}}
      ]
    },
    {
      id:'guild_office_rival_purse', pack:'medieval_life', systems:['guild_elections'],
      title:'A purse for your voice',
      text:'{neighbor} wants an office in the {term:guild} and has a rival for it. A purse arrives at your door, with a request that you speak for {neighbor} at the vote.',
      trigger:{minAge:16, career:{guildRankMin:'master'}},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:16,
      options:[
        {label:'Keep the purse.',
          desc:'Gain money and goodwill. Word of it will cost you Guild Standing.',
          effects:{gold:10,guildStanding:-5,standingCharacter:{participant:'neighbor',amt:6}}},
        {label:'Send it back and tell nobody.',
          desc:'Gain a little Guild Standing. The refusal will still be felt.',
          effects:{guildStanding:2,standingCharacter:{participant:'neighbor',amt:-4}}},
        {label:'Lay the purse before the masters.',
          desc:'Gain much Guild Standing and make an enemy of the sender.',
          effects:{guildStanding:8,standingCharacter:{participant:'neighbor',amt:-15},
            rivalContact:{participant:'neighbor',score:1,cause:'conflict'}}}
      ]
    },
    {
      id:'guild_office_apprentice_limit', pack:'medieval_life', systems:['guild_elections'],
      title:'A limit on apprentices',
      text:'Some masters want the {term:guild} to limit how many apprentices each of them may take. {neighbor} has a young relative looking for a place and asks you to speak against it.',
      trigger:{minAge:16, career:{guildRankMin:'master'}},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:16,
      options:[
        {label:'Support the limit.',
          desc:'Please masters who fear too many hands. Families seeking a place will blame you.',
          effects:{guildStanding:6,popularOpinion:-3,standingCharacter:{participant:'neighbor',amt:-6}}},
        {label:'Speak against it.',
          desc:'Stand with the families and lose Guild Standing among the masters.',
          effects:{guildStanding:-5,popularOpinion:3,standingCharacter:{participant:'neighbor',amt:8}}},
        {label:'Ask for a single exception.',
          desc:'Good words may win one place. Failure will look like divided loyalty.',
          chance:'public_speech',
          success:{text:'The masters allow this one young person a place.',effects:{prestige:2,standingCharacter:{participant:'neighbor',amt:10}}},
          failure:{text:'The masters refuse, and ask whose side you are on.',effects:{guildStanding:-4,standingCharacter:{participant:'neighbor',amt:2}}}}
      ]
    },
    {
      id:'guild_office_chest_short', pack:'medieval_life', systems:['guild_elections'],
      title:'The chest comes up short',
      text:'The common chest of the {term:guild} holds what its members have paid in. You count it with {neighbor}, who has had charge of it, and the sum is short. {neighbor} asks for time before anyone is told.',
      trigger:{minAge:16, career:{guildRankMin:'officer'}},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:16,
      options:[
        {label:'Make up the sum yourself.',
          desc:'Spend your own money, spare the keeper and keep the chest whole.',
          require:{goldMin:10},
          effects:{gold:-10,guildStanding:2,standingCharacter:{participant:'neighbor',amt:10}}},
        {label:'Tell the members now.',
          desc:'Gain Guild Standing for plain dealing and lose the keeper’s goodwill.',
          effects:{guildStanding:6,standingCharacter:{participant:'neighbor',amt:-12}}},
        {label:'Allow the time and say nothing.',
          desc:'The money may come back unnoticed. If not, your silence will count against you.',
          chance:'quiet_gift',
          success:{text:'The money is back before the next count, and nobody asks.',effects:{standingCharacter:{participant:'neighbor',amt:8}}},
          failure:{text:'The shortfall comes out, and so does your silence.',effects:{guildStanding:-9,prestige:-3}}}
      ]
    },

    /* Camp life with a moving following: its leader, its member principals and
       the households in or beside the camp. The mobile readers keep these to
       followings; the words fit herding camps and marching ones alike. */
    {
      id:'late_camp_pasture_quarrel', pack:'late_life',
      title:'Two herds, one meadow',
      text:'Two families in your following claim the same grazing, and each says it came there first. {neighbor} speaks for one of them while the animals crowd each other.',
      trigger:{minAge:16, state:[
        {reader:'mobile_role',args:{following:'current',role:'leader'}}]},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:12,
      options:[
        {label:'Give the grass to the speaker’s family.',
          desc:'Win a firm friend. Others say that you take sides.',
          effects:{prestige:-3,standingCharacter:{participant:'neighbor',amt:10}}},
        {label:'Walk the ground and mark out shares.',
          desc:'A long day of hard work teaches you to divide land and pleases neither side fully.',
          effects:{health:-1,skills:{ste:1},standingCharacter:{participant:'neighbor',amt:-3}}},
        {label:'Buy fodder so neither herd must move.',
          desc:'Spend your own money and be praised for keeping the peace.',
          require:{goldMin:8},
          effects:{gold:-8,prestige:2,standingCharacter:{participant:'neighbor',amt:4}}}
      ]
    },
    {
      id:'late_camp_welcome_thin', pack:'late_life',
      title:'A welcome wearing thin',
      text:'People who live near your camp bring complaints of bare meadows, cut wood and crowds at the water. {neighbor}, who has put up with your people so far, says that patience is running out.',
      trigger:{minAge:16, notGovernment:{succession:['superior_commission']}, state:[
        {reader:'mobile_role',args:{following:'current',role:'leader'}}]},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:12,
      options:[
        {label:'Send gifts to those who complain.',
          desc:'Pay from your own purse to restore goodwill around the camp.',
          require:{goldMin:10},
          effects:{gold:-10,popularOpinion:4,standingCharacter:{participant:'neighbor',amt:8}}},
        {label:'Hold your people to narrower ground.',
          desc:'Your people grumble at the limits. The neighbors notice the effort.',
          effects:{prestige:-4,popularOpinion:2,standingCharacter:{participant:'neighbor',amt:4}}},
        {label:'Answer that the camp stays as it is.',
          desc:'Your people see you stand firm. Those around you will remember it.',
          effects:{prestige:3,popularOpinion:-5,standingCharacter:{participant:'neighbor',amt:-10}}}
      ]
    },
    {
      id:'late_camp_beasts_missing', pack:'late_life',
      title:'The beasts did not come back',
      text:'At first light some of your animals are missing from the night grazing. Their tracks lead off together, so they may have strayed or someone may have driven them.',
      trigger:{minAge:16, state:[
        {reader:'mobile_role',args:{following:'current',role:'member'}}]},
      weight:3, cooldown:12,
      options:[
        {label:'Follow the tracks yourself.',
          desc:'A good tracker earns a name. A failed search costs strength and face.',
          chance:'camp_tracking',
          success:{text:'You find the animals in a hollow and drive them home before dark.',effects:{prestige:4}},
          failure:{text:'The tracks give out, and you come back sore with empty hands.',effects:{health:-1,prestige:-2}}},
        {label:'Pay riders to bring them back.',
          desc:'Spend money and keep out of the saddle.',
          require:{goldMin:6},
          effects:{gold:-6}},
        {label:'Ask the others to make up the loss.',
          desc:'Your household is helped, and people think less of your care.',
          effects:{prestige:-4}}
      ]
    },
    {
      id:'late_camp_trampled_crop', pack:'late_life',
      title:'Hoofprints in the grain',
      text:'Animals from your own string got into a sown field overnight. {neighbor} stands among the broken stalks and asks who will answer for the loss.',
      trigger:{minAge:16, notGovernment:{succession:['superior_commission']}, state:[
        {reader:'mobile_coalition_member',args:{following:'current'}}]},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:12,
      options:[
        {label:'Pay for the crop.',
          desc:'Settle at once with your own money and part on good terms.',
          require:{goldMin:6},
          effects:{gold:-6,popularOpinion:2,standingCharacter:{participant:'neighbor',amt:10}}},
        {label:'Work the field to make it good.',
          desc:'Hard days of labor repair part of the harm.',
          effects:{health:-1,standingCharacter:{participant:'neighbor',amt:6}}},
        {label:'Deny that the animals were yours.',
          desc:'Good words may end the matter for nothing. A lie that fails will cost much more.',
          chance:'public_speech',
          success:{text:'Nobody can prove whose animals they were, though the doubt stays.',effects:{standingCharacter:{participant:'neighbor',amt:-4}}},
          failure:{text:'The tracks lead straight to your tent.',effects:{prestige:-4,popularOpinion:-3,standingCharacter:{participant:'neighbor',amt:-12}}}}
      ]
    },
    {
      id:'late_camp_lean_season', pack:'late_life',
      title:'Thin animals, thin stores',
      text:'The following camped here is short of food, and the shortage has reached your door. {neighbor}’s household has even less than yours and asks what you can spare.',
      trigger:{minAge:16, state:[
        {reader:'mobile_camp_household',args:{following:'current'}},
        {reader:'mobile_scarcity',args:{following:'current'}}]},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:12,
      options:[
        {label:'Buy food for both households.',
          desc:'Spend your own money. The camp’s common store stays as it is.',
          require:{goldMin:8},
          effects:{gold:-8,standingCharacter:{participant:'neighbor',amt:12}}},
        {label:'Go out and forage together.',
          desc:'Cold and distance wear on you, and the shared work is remembered.',
          effects:{health:-1,standingCharacter:{participant:'neighbor',amt:6}}},
        {label:'Keep what you have for your own.',
          desc:'Your household stays fed, and your neighbor will not forget the refusal.',
          effects:{standingCharacter:{participant:'neighbor',amt:-12}}}
      ]
    },
    {
      id:'late_camp_neighbor_herd', pack:'late_life',
      title:'A herd gone in a night',
      text:'{neighbor} has come back from the grazing with nothing. Thieves, wolves or a bad night may have done it, and that household has little else to live on.',
      trigger:{minAge:16, state:[
        {reader:'mobile_camp_household',args:{following:'current'}}]},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:12,
      options:[
        {label:'Help them buy new stock.',
          desc:'A costly gift that people will speak of.',
          require:{goldMin:12},
          effects:{gold:-12,prestige:3,standingCharacter:{participant:'neighbor',amt:15}}},
        {label:'Join the search.',
          desc:'You may recover part of the herd, or only tire yourself.',
          chance:'camp_tracking',
          success:{text:'You turn up part of the herd by a stream.',effects:{prestige:2,standingCharacter:{participant:'neighbor',amt:12}}},
          failure:{text:'You find nothing and come home worn out.',effects:{health:-1,standingCharacter:{participant:'neighbor',amt:4}}}},
        {label:'Say that you have nothing to spare.',
          desc:'Keep your money and strength, and lose goodwill.',
          effects:{standingCharacter:{participant:'neighbor',amt:-8}}}
      ]
    },
    /* Lords who stand with or against the ruling house, and rulers whose own
       lords do. The crownBloc condition reads the court’s current allegiances;
       these choices change standing and leave allegiance to the bloc rules. */
    {
      id:'crown_bloc_grant_witness', pack:'medieval_life', systems:['crown_bloc'],
      title:'A witness to the grant',
      text:'A messenger comes from {liege}. The ruler is granting land to a favorite and wants friendly houses to witness it. Others had hoped to have that land.',
      trigger:{minAge:16, isVassal:true, crownBloc:'aligned'},
      weight:3, cooldown:12,
      options:[
        {label:'Go to court and witness it.',
          desc:'Spend your strength on the road and be seen at the ruler’s side.',
          effects:{health:-1,prestige:4,opinionLiege:8}},
        {label:'Send a gift and your agreement.',
          desc:'Pay to be counted a friend without making the journey.',
          require:{goldMin:8},
          effects:{gold:-8,opinionLiege:4}},
        {label:'Find a reason to stay away.',
          desc:'Keep the goodwill of those who wanted the land. The ruler will notice.',
          effects:{prestige:2,popularOpinion:2,opinionLiege:-10}}
      ]
    },
    {
      id:'crown_bloc_ruler_visit', pack:'medieval_life', systems:['crown_bloc'],
      title:'The ruler means to stay',
      text:'Word comes from {liege}. The ruler and a long train of followers mean to lodge with you for some days, an honor and a heavy cost.',
      trigger:{minAge:16, isVassal:true, crownBloc:'aligned'},
      weight:3, cooldown:20,
      options:[
        {label:'Feast them from your own stores.',
          desc:'Spend heavily and gain much honor.',
          require:{goldMin:20},
          effects:{gold:-20,prestige:10,opinionLiege:8}},
        {label:'Take what is needed from your people.',
          desc:'Keep your money and the honor of the visit. Your people will resent it.',
          effects:{prestige:5,opinionLiege:4,popularOpinion:-8}},
        {label:'Say that your stores are too poor.',
          desc:'Pay nothing. The ruler will take it as a slight.',
          effects:{prestige:-4,opinionLiege:-12}}
      ]
    },
    {
      id:'crown_bloc_sworn_league', pack:'medieval_life', systems:['crown_bloc'],
      title:'An oath among the discontented',
      text:'Houses with grievances against the ruler of {liege} are meeting in private. They know that you are out of favor too, and ask you to swear to stand with them.',
      trigger:{minAge:16, isVassal:true, crownBloc:'opposed'},
      weight:4, cooldown:16,
      options:[
        {label:'Swear with them.',
          desc:'Gain a name for courage and anger the ruler further.',
          effects:{prestige:8,opinionLiege:-12}},
        {label:'Carry their names to the ruler.',
          desc:'Win back much favor at the cost of your good name.',
          effects:{prestige:-10,opinionLiege:20}},
        {label:'Send excuses and stay out of it.',
          desc:'Risk little. People will call you timid.',
          effects:{prestige:-3,opinionLiege:2}}
      ]
    },
    {
      id:'crown_bloc_passed_over', pack:'medieval_life', systems:['crown_bloc'],
      title:'Passed over',
      text:'The ruler of {liege} has given an honor that your family hoped for to a house in better favor.',
      trigger:{minAge:16, isVassal:true, crownBloc:'opposed'},
      weight:3, cooldown:16,
      options:[
        {label:'State your claim before the court.',
          desc:'Good words may win amends. Failure will deepen the quarrel.',
          chance:'public_speech',
          success:{text:'The ruler hears you out and offers amends.',effects:{prestige:6,opinionLiege:10}},
          failure:{text:'The ruler turns away while you are still speaking.',effects:{prestige:-4,opinionLiege:-8}}},
        {label:'Send a rich gift to mend matters.',
          desc:'Spend heavily to be thought of more kindly.',
          require:{goldMin:15},
          effects:{gold:-15,opinionLiege:12}},
        {label:'Turn your back on the court.',
          desc:'Please those at home who share the grievance, and drift further from the ruler.',
          effects:{popularOpinion:3,opinionLiege:-6}}
      ]
    },
    {
      id:'crown_bloc_loyal_due', pack:'medieval_life', systems:['crown_bloc'],
      title:'Loyalty looks for its reward',
      text:'Those among your {term:vassal.other} who have stood by your house now look for some sign that it was worth their while.',
      trigger:{minAge:16, isLiege:true, crownBloc:'supported'},
      weight:3, cooldown:12,
      options:[
        {label:'Hand out rich gifts.',
          desc:'Spend heavily, gain honor and win goodwill from one of your {term:vassal.other}.',
          require:{goldMin:20},
          effects:{gold:-20,prestige:6,custom:'vassal_favor'}},
        {label:'Grant a place of honor at your side.',
          desc:'Keep your money and give up some of your own dignity.',
          effects:{prestige:-5,custom:'vassal_favor'}},
        {label:'Say that loyalty needs no price.',
          desc:'Give nothing away. One of your {term:vassal.other} will take it badly.',
          effects:{prestige:2,custom:'vassal_snub'}}
      ]
    },
    {
      id:'crown_bloc_ruler_challenged', pack:'medieval_life', systems:['crown_bloc'],
      title:'Voices against your house',
      text:'Some of your {term:vassal.other} no longer stand with your house, and what they say about your rule is being repeated.',
      trigger:{minAge:16, isLiege:true, crownBloc:'challenged'},
      weight:4, cooldown:12,
      options:[
        {label:'Answer them before the whole court.',
          desc:'Good words may raise your name. Failure will cost you honor and goodwill.',
          chance:'public_speech',
          success:{text:'You answer each complaint, and the talk dies down.',effects:{prestige:8}},
          failure:{text:'Your answer is mocked, and one of the listeners leaves in anger.',effects:{prestige:-6,custom:'vassal_snub'}}},
        {label:'Send gifts to win goodwill.',
          desc:'Spend money to please one of your {term:vassal.other}.',
          require:{goldMin:15},
          effects:{gold:-15,custom:'vassal_favor'}},
        {label:'Make your displeasure felt.',
          desc:'Look strong and leave one of your {term:vassal.other} bitter.',
          effects:{prestige:4,popularOpinion:-2,custom:'vassal_snub'}}
      ]
    },
    /* Households under courts that choose their ruler. The people here are
       neighbors, messengers and witnesses. No candidate or incumbent speaks
       or acts, and these choices leave the selection to its own rules. */
    {
      id:'late_choice_hearth_question', pack:'late_life',
      title:'How is one chosen?',
      text:{forms:{select:'value',param:'government',cases:{
        elective_monarchy:'{neighbor} sits by your hearth and asks how a {term:king} is chosen when no son simply takes the throne. The children are listening.',
        other:'{neighbor} sits by your hearth and asks how the next leader is chosen when the place falls empty. The children are listening.'}}},
      trigger:{minAge:16, government:{succession:['crown_election']}, notStationFlags:['rulesRealm'], state:[
        {reader:'political_selection',args:{status:'active'}},
        {reader:'political_selection',args:{status:'vacancy'},not:true}]},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:2, cooldown:24,
      options:[
        {label:'Go together to hear the old people.',
          desc:'A long walk and a late night teach you something of public affairs.',
          effects:{health:-1,skills:{lea:1},standingCharacter:{participant:'neighbor',amt:4}}},
        {label:'Explain it as you understand it.',
          desc:'A clear account earns respect. A muddled one will be repeated.',
          chance:'public_speech',
          success:{text:'Your account is clear, and your neighbor repeats it to others.',effects:{prestige:4,standingCharacter:{participant:'neighbor',amt:4}}},
          failure:{text:'You lose the thread, and someone older corrects you.',effects:{prestige:-3,standingCharacter:{participant:'neighbor',amt:-2}}}},
        {label:'Say such matters belong to others.',
          desc:'Finish your work and earn a little. Your neighbor thinks you care for nothing else.',
          effects:{gold:3,standingCharacter:{participant:'neighbor',amt:-4}}}
      ]
    },
    {
      id:'late_choice_messenger', pack:'late_life',
      title:'A rider with the news',
      text:{forms:{select:'value',param:'government',cases:{
        elective_monarchy:'The throne is empty. A rider carrying letters about it reaches your door at dusk with a tired mount, and asks for a bed and feed.',
        other:'The leader’s place is empty. A messenger carrying word of it reaches your door at dusk with a tired mount, and asks for a bed and feed.'}}},
      trigger:{minAge:16, government:{succession:['crown_election']}, notStationFlags:['rulesRealm'], state:[
        {reader:'political_selection',args:{status:'vacancy'}}]},
      weight:3, cooldown:12,
      options:[
        {label:'Lodge the rider and feed the mount.',
          desc:'Pay for the night and be known as a house that helps.',
          require:{goldMin:5},
          effects:{gold:-5,prestige:4}},
        {label:'Guide the rider onward in the dark.',
          desc:'Lose your sleep on the road and learn how news is carried and received.',
          effects:{health:-1,skills:{dip:1}}},
        {label:'Charge for the bread and straw.',
          desc:'Earn some money. People will say that you traded on bad news.',
          effects:{gold:4,prestige:-3}}
      ]
    },
    {
      id:'late_choice_stores', pack:'late_life',
      title:'Grain before a decision',
      text:{forms:{select:'value',param:'government',cases:{
        elective_monarchy:'No new {term:king} has been chosen, and some sellers are holding back their grain. {neighbor} asks whether your two houses will buy stores together.',
        other:'No new leader has been chosen, and some sellers are holding back their grain. {neighbor} asks whether your two houses will buy stores together.'}}},
      trigger:{minAge:16, government:{succession:['crown_election']}, notStationFlags:['rulesRealm'], state:[
        {reader:'political_selection',args:{status:'vacancy'}}]},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:12,
      options:[
        {label:'Buy for both houses and share.',
          desc:'Spend the most and earn your neighbor’s lasting thanks.',
          require:{goldMin:8},
          effects:{gold:-8,standingCharacter:{participant:'neighbor',amt:10}}},
        {label:'Buy for your own house only.',
          desc:'Eat well through the waiting. Your neighbor will feel left out.',
          require:{goldMin:4},
          effects:{gold:-4,health:1,standingCharacter:{participant:'neighbor',amt:-4}}},
        {label:'Wait for the market to settle.',
          desc:'Spend nothing now. You may be proved sensible, or go short.',
          chance:'quiet_gift',
          success:{text:'The sellers open their stores again, and your money is still in the house.',effects:{prestige:2}},
          failure:{text:'Prices climb while you wait, and the house eats poorly.',effects:{health:-1}}}
      ]
    },
    {
      id:'late_choice_two_names', pack:'late_life',
      title:'Two names at one table',
      text:{forms:{select:'value',param:'government',cases:{
        elective_monarchy:'More than one man is spoken of for the throne. At your table {neighbor} praises one, your own kin praise another, and both look to you.',
        other:'More than one man is spoken of for the leader’s place. At your table {neighbor} praises one, your own kin praise another, and both look to you.'}}},
      trigger:{minAge:16, government:{succession:['crown_election']}, notStationFlags:['rulesRealm'], state:[
        {reader:'political_selection',args:{status:'competing'}}]},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:12,
      options:[
        {label:'Agree with your neighbor.',
          desc:'Win a friend’s warmth. Others will hear that your house has taken a side.',
          effects:{prestige:-2,standingCharacter:{participant:'neighbor',amt:8}}},
        {label:'Urge both to leave it to those who decide.',
          desc:'Calm words may earn respect. Clumsy ones will anger the table.',
          chance:'public_speech',
          success:{text:'The quarrel cools, and people remember who cooled it.',effects:{prestige:4,skills:{dip:1}}},
          failure:{text:'Both sides turn on you for refusing to choose.',effects:{prestige:-3,standingCharacter:{participant:'neighbor',amt:-4}}}},
        {label:'Forbid the subject under your roof.',
          desc:'Keep your house out of the talk. Your neighbor takes offense.',
          effects:{prestige:1,standingCharacter:{participant:'neighbor',amt:-6}}}
      ]
    },
    {
      id:'late_pledge_absent', pack:'late_life',
      title:'A pledge still to give',
      text:'{witness} has pledged loyalty to the leader and asks whether your household has done the same. Going to give your word would take a working day.',
      trigger:{minAge:16, government:{succession:['crown_election']}, stationFlags:['isFree'], notStationFlags:['rulesRealm'], state:[
        {reader:'political_selection',args:{status:'active'}},
        {reader:'political_selection',args:{status:'vacancy'},not:true}]},
      participants:[{slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['witness'], weight:2, cooldown:24,
      options:[
        {label:'Go and give your word in person.',
          desc:'Lose a day’s earnings and be counted among those who came.',
          require:{goldMin:3},
          effects:{gold:-3,prestige:4,standingCharacter:{participant:'witness',amt:4}}},
        {label:'Ask the witness to carry your word.',
          desc:'Keep your working day. It counts for less, and you are asking a favor.',
          effects:{prestige:1,standingCharacter:{participant:'witness',amt:-3}}},
        {label:'Stay at your work and say nothing.',
          desc:'Earn from the day. Your absence will be noticed.',
          effects:{gold:4,prestige:-4}}
      ]
    },
    {
      id:'later_crown_oath', pack:'later_life',
      title:'The oath of loyalty',
      text:'Free people of the district are called to swear loyalty to the {term:king}. {witness} warns that a sworn oath will still bind you if another man later seeks the throne.',
      trigger:{minAge:16, stationFlags:['isFree'], notStationFlags:['rulesRealm'], state:[
        {reader:'sovereign_government',args:{formId:'elective_monarchy'}},
        {reader:'political_selection',args:{status:'active'}},
        {reader:'political_selection',args:{status:'vacancy'},not:true}]},
      participants:[{slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['witness'], weight:2, cooldown:24,
      options:[
        {label:'Swear openly with your neighbors.',
          desc:'A tiring journey puts your name among the loyal.',
          effects:{health:-1,prestige:5,standingCharacter:{participant:'witness',amt:3}}},
        {label:'Send a gift and an excuse.',
          desc:'Pay to stay unsworn. The excuse may be accepted or remembered against you.',
          require:{goldMin:6},
          chance:'quiet_gift',
          success:{text:'The gift is taken, and nobody asks again.',effects:{gold:-6}},
          failure:{text:'The gift is taken, and your name is still noted as missing.',effects:{gold:-6,prestige:-5}}},
        {label:'Stay at home without a word.',
          desc:'Keep your day’s earnings and risk your good name.',
          effects:{gold:3,prestige:-4,standingCharacter:{participant:'witness',amt:-4}}}
      ]
    },
    {
      id:'later_crown_refusal_recorded', pack:'later_life',
      title:'A refusal on record',
      text:'A refusal is on record in the open choice of a {term:king}. {candidate} still stands, and you may weigh what your own voice should say.',
      trigger:{minAge:16, notStationFlags:['rulesRealm'], state:[
        {reader:'sovereign_government',args:{formId:'elective_monarchy'}},
        {reader:'political_selection',args:{status:'withheld'}},
        {reader:'political_selection',args:{status:'nomination'}}]},
      participants:[{slot:'candidate',source:'context',required:true}],
      participantCards:['candidate'], weight:3, cooldown:12,
      options:[
        {label:'Review giving your recognition.',
          desc:'See the current authority and obligations before confirming. Cancelling spends nothing.',
          review:{type:'constituent_decision',args:{participant:'candidate',action:'support'},refusalOption:2}},
        {label:'Review withholding your own.',
          desc:'Record only your own refusal after seeing what it means. Cancelling spends nothing.',
          review:{type:'constituent_decision',args:{participant:'candidate',action:'withhold'},refusalOption:2}},
        {label:'Leave the decision open.',
          desc:'Spend nothing and declare no support.',
          effects:{}}
      ]
    },
    /* Succession and recognition from 1096. Households under a court of ruling
       kin meet the choosing of a leader. Events that list no options here take
       an earlier event's choices below the push. */
    {
      id:'later_kin_two_names', pack:'later_life',
      title:'Two names at one table',
      text:'More than one of the ruling kin is spoken of for the leader’s place. At your table {neighbor} praises one, your own relatives praise another, and both look to you.',
      trigger:{minAge:16, yearMin:1096, government:{succession:['kin_acclamation']}, notStationFlags:['rulesRealm'], state:[
        {reader:'political_selection',args:{status:'competing'}}]},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:12
    },
    {
      id:'later_kin_child_only', pack:'later_life',
      title:'Only children to name',
      text:'Those of the ruling kin who might take the leader’s place are still children. {neighbor} expects unsettled months and asks what your house means to do.',
      trigger:{minAge:16, yearMin:1096, government:{succession:['kin_acclamation']}, notStationFlags:['rulesRealm'], state:[
        {reader:'political_selection',args:{status:'minority'}}]},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:3, cooldown:12,
      options:[
        {label:'Send food to those who care for the children.',
          desc:'Pay from your own purse and be remembered for it.',
          require:{goldMin:6},
          effects:{gold:-6,prestige:5}},
        {label:'Share the night watch with your neighbor.',
          desc:'Lose sleep and gain a household that will stand by yours.',
          effects:{health:-1,standingCharacter:{participant:'neighbor',amt:8}}},
        {label:'Look after your own and wait.',
          desc:'Keep your time for work. Your neighbor will remember the refusal.',
          effects:{gold:3,standingCharacter:{participant:'neighbor',amt:-5}}}
      ]
    },
    {
      id:'later_kin_refusal_recorded', pack:'later_life',
      title:'A refusal on record',
      text:'Support has been openly refused while the leader’s place is empty. {candidate} still stands, and people ask what you make of it.',
      trigger:{minAge:16, yearMin:1096, government:{succession:['kin_acclamation']}, notStationFlags:['rulesRealm'], state:[
        {reader:'political_selection',args:{status:'withheld'}}]},
      participants:[{slot:'candidate',source:'context',required:true}],
      participantCards:['candidate'], weight:3, cooldown:12,
      options:[
        {label:'Review giving your recognition.',
          desc:'Only a current voice in the choice can give it. Cancelling spends nothing.',
          review:{type:'constituent_decision',args:{participant:'candidate',action:'support'},refusalOption:2}},
        {label:'Speak well of that name to your neighbors.',
          desc:'A good speech earns respect. A poor one marks your house.',
          chance:'public_speech',
          success:{text:'Your neighbors listen and repeat what you said.',effects:{prestige:4}},
          failure:{text:'Your words are taken badly, and people remember whose side you took.',effects:{prestige:-3}}},
        {label:'Keep your own counsel.',
          desc:'Spend nothing and declare no support.',
          effects:{}}
      ]
    },
    /* Hereditary lords seek acceptance for an heir. A court that chooses or
       recognizes its ruler keeps its own events instead. */
    {
      id:'later_heir_household_oath', pack:'later_life',
      title:'An oath to the heir',
      text:'Free people of the district are called to swear that they will accept the ruler’s named heir. {witness} warns that a sworn oath will still bind you if another claimant comes forward.',
      trigger:{minAge:16, yearMin:1096, government:{holders:['feudal_vassals'],succession:['dynastic']},
        stationFlags:['isFree'], notStationFlags:['isLanded','rulesRealm'], state:[
          {reader:'political_selection',args:{status:'active'},not:true},
          {reader:'royal_recognition',args:{status:'active'},not:true}]},
      participants:[{slot:'witness',source:'local_witness',required:true,createFallback:true,sameHome:true}],
      participantCards:['witness'], weight:2, cooldown:40
    },
    {
      id:'later_heir_two_claims', pack:'later_life',
      title:'Two names at one table',
      text:'People are already arguing over who should follow the ruler. At your table {neighbor} praises one claimant, your own relatives praise another, and both look to you.',
      trigger:{minAge:16, yearMin:1096, government:{holders:['feudal_vassals'],succession:['dynastic']},
        notStationFlags:['isLanded','rulesRealm'], state:[
          {reader:'political_selection',args:{status:'active'},not:true},
          {reader:'royal_recognition',args:{status:'active'},not:true}]},
      participants:[{slot:'neighbor',source:'local_neighbor',required:true,createFallback:true,sameHome:true}],
      participantCards:['neighbor'], weight:1, cooldown:40
    },
    {
      id:'later_heir_vassal_oath', pack:'later_life', systems:['feudal_service'],
      title:'Swear to the heir',
      text:'A messenger comes from {liege}. While still living, the ruler wants those who hold land to swear that they will accept the named heir.',
      trigger:{minAge:16, yearMin:1096, government:{holders:['feudal_vassals'],succession:['dynastic']},
        isVassal:true, stationFlags:['isLanded'], state:[
          {reader:'political_selection',args:{status:'active'},not:true},
          {reader:'royal_recognition',args:{status:'active'},not:true}]},
      weight:3, cooldown:40,
      options:[
        {label:'Go and swear in person.',
          desc:'The journey is hard, and your loyalty will be remembered.',
          effects:{health:-1,prestige:2,opinionLiege:8}},
        {label:'Send a deputy with a gift.',
          desc:'Pay to be counted without making the journey.',
          require:{goldMin:10},
          effects:{gold:-10,opinionLiege:3}},
        {label:'Stay away and remain unsworn.',
          desc:'Others will respect your freedom of choice. The ruler will resent it.',
          effects:{prestige:3,opinionLiege:-10}}
      ]
    },
    {
      id:'later_heir_ruler_oath', pack:'later_life', systems:['feudal_service'],
      title:'Oaths for your heir',
      text:'There is still a young child in your house. Your advisers urge you to have your {term:vassal.other} swear now that they will accept your heir after you.',
      trigger:{minAge:16, yearMin:1096, government:{holders:['feudal_vassals'],succession:['dynastic']},
        isLiege:true, hasYoungChild:true, stationFlags:['rulesRealm'], state:[
          {reader:'political_selection',args:{status:'active'},not:true},
          {reader:'royal_recognition',args:{status:'active'},not:true}]},
      weight:3, cooldown:40,
      options:[
        {label:'Call them together and feast them.',
          desc:'Pay for the gathering, raise your name and please one of your {term:vassal.other}.',
          require:{goldMin:20},
          effects:{gold:-20,prestige:6,custom:'vassal_favor'}},
        {label:'Require the oath and give nothing.',
          desc:'Show your strength and leave one of your {term:vassal.other} bitter.',
          effects:{prestige:4,custom:'vassal_snub'}},
        {label:'Leave it for another year.',
          desc:'Spend nothing. People will say you are unsure of your own house.',
          effects:{prestige:-3}}
      ]
    }
  );

  /* Later assembly communities, patrons, clients, camps and households under a
     chosen ruler meet the same decisions under the later-start pack, each with
     its own records. */
  FBDATA.events.slice(firstEvent).forEach(function (ev) {
    if (ev.id.indexOf('late_assembly_') !== 0 && ev.id.indexOf('late_patron_') !== 0 &&
        ev.id.indexOf('late_camp_') !== 0 && ev.id.indexOf('late_choice_') !== 0) return;
    var later = JSON.parse(JSON.stringify(ev));
    later.id = ev.id.replace('late_', 'later_');
    later.pack = 'later_life';
    FBDATA.events.push(later);
  });

  function added(id) {
    return FBDATA.events.slice(firstEvent).filter(function (ev) { return ev.id === id; })[0];
  }
  function copied(value) { return JSON.parse(JSON.stringify(value)); }
  /* A court of ruling kin from 1096 meets the same household questions as a
     court that elects, under its own ids. */
  [['hearth_question', [
    {reader:'political_selection',args:{status:'active'}},
    {reader:'political_selection',args:{status:'vacancy'},not:true}]],
  ['messenger', [{reader:'political_selection',args:{status:'vacancy'}}]],
  ['stores', [{reader:'political_selection',args:{status:'vacancy'}}]]].forEach(function (row) {
    var kin = copied(added('late_choice_' + row[0]));
    kin.id = 'later_kin_' + row[0];
    kin.pack = 'later_life';
    kin.trigger = {minAge:16, yearMin:1096, government:{succession:['kin_acclamation']},
      notStationFlags:['rulesRealm'], state:row[1]};
    FBDATA.events.push(kin);
  });
  added('later_kin_two_names').options = copied(added('late_choice_two_names').options);
  added('later_heir_two_claims').options = copied(added('late_choice_two_names').options);
  added('later_heir_household_oath').options = copied(added('later_crown_oath').options);
}());
