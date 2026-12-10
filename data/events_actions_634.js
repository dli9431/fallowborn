/* Fallowborn — events queued by the 634 daily focuses and deeds
   (data/actions_634.js). Each event is a literal record in the shared event
   schema (docs/MODDING.md); its trigger names the bookmark or period it
   belongs to. The deeds that queue them carry the same years: fitting out a
   fighter for the campaigns, judgment in the mosque, and the Roman court's
   hearings while the wars go on. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];
FBDATA.events.push(
{ id:'campaign_supplies_634', title:'Supplies for the Campaign', yearMin:622, yearMax:661,
  trigger:{ never:true }, /* queued by the "Help equip the campaigns" deed */
  text:'A young man of your quarter is to ride with the next army, but he has no mount and only an old sword. His family asks the neighbors for help, as families do when a son goes out on campaign.',
  options:[
    { label:'Give him a riding camel and provisions. (20 gold)', require:{ goldMin:20 },
      desc:'He rides out well mounted, and the quarter speaks of your generosity.',
      effects:{ gold:-20, piety:8, prestige:4 } },
    { label:'Give him a sword and shield you can spare. (8 gold)', require:{ goldMin:8 },
      desc:'Not a mount, but he will not go unarmed.',
      effects:{ gold:-8, piety:4, prestige:2 } },
    { label:'Pray for him and his companions.', desc:'Your prayers go with them.', effects:{ piety:1 } }
  ]},
{ id:'mosque_judgment_634', title:'Judgment in the Mosque', yearMin:622, yearMax:680,
  trigger:{ never:true }, /* opened by Hold court for a Muslim ruler */
  text:'People bring their disputes to you in the mosque. Two families quarrel over the water of a shared well; a fighter back from Iraq claims a larger share of the spoils than his companions; and a widow asks for help from the common fund.',
  options:[
    { label:'Hear both families and divide the water fairly.',
      desc:'Patience in judgment is remembered in every quarter.',
      effects:{ prestige:5, skills:{ dip:1 }, popularOpinion:5 } },
    { label:'Hold the fighter to the agreed shares.',
      desc:'The rule is kept, and the fighter grumbles.',
      effects:{ prestige:3, piety:2, popularOpinion:-2 } },
    { label:'Give the widow her portion from the fund.', require:{ goldMin:4 },
      desc:'The community sees its poor provided for.',
      effects:{ gold:-4, piety:5, popularOpinion:4 } }
  ]},
{ id:'wartime_petitions_634', title:'Petitions in Wartime', yearMin:610, yearMax:680,
  trigger:{ never:true }, /* opened by Hold court for a Roman ruler from 610 */
  text:'The court hears petitions while the war goes on. Refugees from the eastern cities ask for land; a city council begs relief from its taxes while raiders ride through its fields; and a general asks for silver to pay his men.',
  options:[
    { label:'Settle the refugees on vacant land.',
      desc:'Empty fields are worked again, and the refugees bless your name.',
      effects:{ prestige:4, skills:{ dip:1 }, popularOpinion:5 } },
    { label:'Grant the council its relief.', require:{ goldMin:5 },
      desc:'The treasury is lighter, and the city is grateful.',
      effects:{ gold:-5, prestige:2, popularOpinion:6 } },
    { label:'Send the silver to the general.', require:{ goldMin:6 },
      desc:'The army is paid, and the war goes on.',
      effects:{ gold:-6, prestige:4, skills:{ mar:1 } } }
  ]}
);
