/* Public life. Events here use the life packs declared in
   data/events_household_life.js. Keep every event a literal object inside the
   one push below: the language catalog reads this source without running it. */
(function () {
  'use strict';
  FBDATA.eventChances = FBDATA.eventChances || {};
  FBDATA.eventChances.later_office_answer = {base:0.4,min:0.1,max:0.9,steps:[{kind:'skill',id:'ste',factor:0.04}]};
  FBDATA.events = FBDATA.events || [];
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
    }
  );
}());
