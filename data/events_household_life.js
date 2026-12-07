/* Household life. The three life packs are declared here once for the
   household, faith and public life files; each event names its own pack.
   late_life serves late antiquity. medieval_life is open by period in both
   medieval eras and takes no state readers. later_life holds reader and dated
   events for the later starts it names. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.late_life = { eras:['late_antique'] };
  FBDATA.eventPacks.medieval_life = { eras:['early_medieval','high_medieval'] };
  FBDATA.eventPacks.later_life = { eras:['early_medieval','high_medieval'], bookmarkIds:['711','800','1096','1204','1241'] };

  var firstEvent = FBDATA.events.length;

/* The catalog extractor reads the literal entries of the first push call in an
   event file, so authored text belongs inside it. Shared parts are copied onto
   sibling events below it. */
FBDATA.events.push(

/* ---------- plague years, 541 to 750 ---------- */
{ id:'late_pestilence_arrives', pack:'late_life', title:'The Pestilence',
  trigger:{ chance:0.02, notFlags:['plague_here'], yearMin:541, yearMax:750 }, childhood:true, weight:6, cooldown:40,
  text:'It came along the roads and the quays, they say. First the fever, then swellings in the groin and under the arm, then more dead than the living can bury. The pestilence has reached {province}.',
  options:[
    { label:'{god} preserve us.', desc:'There is little to do now but bar the door and pray.',
      effects:{ setFlag:'plague_here', piety:3,
        marketShock:{ id:'pestilence', source:'pestilence', provinceId:'home',
          production:-0.18, demand:-0.10, flow:-0.30, severe:true, seasons:12 },
        log:'Pestilence reached {province}.' } },
    { label:'Buy food before the market empties.', require:{ goldMin:6 },
      desc:'Silver spent now keeps your household fed and indoors.',
      effects:{ setFlag:'plague_here', gold:-6, health:1,
        marketShock:{ id:'pestilence', source:'pestilence', provinceId:'home',
          production:-0.18, demand:-0.10, flow:-0.30, severe:true, seasons:12 },
        log:'Pestilence reached {province}.' } },
    { label:'Carry water to the stricken houses.', require:{ minAge:14, societalRoles:['serf','commoner','gentry'] },
      desc:'The neighbours will remember it, if the fever spares you.', chance:0.6,
      success:{ text:'You go from door to door and come home well. Nobody on your lane will forget it.',
        effects:{ setFlag:'plague_here', piety:6, prestige:4, popularOpinion:4,
          marketShock:{ id:'pestilence', source:'pestilence', provinceId:'home',
            production:-0.18, demand:-0.10, flow:-0.30, severe:true, seasons:12 },
          log:'Pestilence reached {province}.' } },
      failure:{ text:'The fever follows you home.',
        effects:{ setFlag:'plague_here', setFlag2:'ill', piety:4, health:-2,
          marketShock:{ id:'pestilence', source:'pestilence', provinceId:'home',
            production:-0.18, demand:-0.10, flow:-0.30, severe:true, seasons:12 },
          log:'Pestilence reached {province}.' } } }
  ]},

/* ---------- raids of late antiquity ----------
   One raider for each date and region. The windows of two raiders never
   overlap in a county. */
{ id:'late_raid_saxon_ships', pack:'late_life', title:'Saxon Keels',
  trigger:{ tierMax:2, coastal:true, yearMin:451, yearMax:520, chance:0.12,
    countyIds:['boulogne','bruges','rouen','caen','bayeux','st_brieuc','quimper','vannes','nantes','poitiers','bordeaux'] },
  childhood:true, weight:8, cooldown:8,
  text:'Low boats run up on the sand before the watch can shout. Saxon pirates spill out of them, after cattle, silver and people to sell.',
  options:[
    { label:'Slip away with what you can carry.', desc:'Better a lighter purse than a shallow grave.',
      effects:{ gold:-5, log:'Survived a raid by hiding.' } },
    { label:'Stand with the {term:levy} on the road.', require:{ minAge:16 },
      desc:'Glory if the line holds; a wound and ashes if it breaks.', chance:0.45,
      success:{ text:'The line holds. The raiders gather their dead and go, and people remember who stood.',
        effects:{ prestige:15, skills:{mar:2}, addTrait:'brave', log:'Helped drive off a raid.' } },
      failure:{ text:'The line breaks in moments. You wake wounded among the ashes.',
        effects:{ health:-3, gold:-8, addTrait:'scarred' } } },
    { label:'Hide in the {term:temple} and pray.', desc:'{god} may shield the {term:altar}, or the raiders may look there first.', chance:0.5,
      success:{ text:'The raiders, laden elsewhere, pass the {term:temple} by. A miracle, plainly.', effects:{ piety:8 } },
      failure:{ text:'The {term:temple} is exactly where they went first.', effects:{ gold:-10, health:-2 } } }
  ]},
{ id:'late_raid_irish_boats', pack:'late_life', title:'Boats from Ireland',
  trigger:{ tierMax:2, coastal:true, yearMin:451, yearMax:550, chance:0.12,
    countyIds:['cornwall','exeter','cardiff','carmarthen','cardigan','gwynedd','chester','lancaster','carlisle','whithorn'] },
  childhood:true, weight:8, cooldown:8,
  text:'Hide boats come in on the morning tide. Raiders from Ireland are ashore, rounding up cattle and anyone young enough to sell.' },
{ id:'late_raid_vandal_sails', pack:'late_life', title:'Sails from Africa',
  trigger:{ tierMax:2, coastal:true, yearMin:451, yearMax:477, chance:0.12,
    countyIds:['genoa','pisa','viterbo','roma','capua','salerno','reggio','cosenza','taranto','brindisi','bari','ancona','palermo','messina','siracusa'] },
  childhood:true, weight:8, cooldown:8,
  text:'Warships out of Africa stand in toward the shore. Vandal crews land to strip whatever can be carried back to the boats, people included.' },
{ id:'late_raid_danube_riders', pack:'late_life', title:'Riders from Beyond the Danube',
  trigger:{ tierMax:2, yearMin:451, yearMax:560, chance:0.12,
    countyIds:['vidin','silistra','pliska','serdica','philippopolis','adrianople','skopje','serres','thessaloniki'] },
  childhood:true, weight:8, cooldown:8,
  text:'Horsemen have crossed the river. They burn the outlying farms, drive off the herds and tie their captives in lines.' },
{ id:'late_raid_slav_bands', pack:'late_life', title:'War Bands in the Valley',
  trigger:{ tierMax:2, yearMin:561, yearMax:700, chance:0.12,
    countyIds:['thessaloniki','serres','larissa','athens','thebes','korinth','sparta','ioannina','dyrrachion','adrianople','philippopolis','split','zadar'] },
  childhood:true, weight:8, cooldown:8,
  text:'Slav war bands have come down from the north. They move quickly through the woods and hills, taking grain, beasts and captives.' },
{ id:'late_raid_lombard_spears', pack:'late_life', title:'Lombard Spears',
  trigger:{ tierMax:2, yearMin:568, yearMax:680, chance:0.12,
    countyIds:['genoa','ravenna','roma','viterbo','perugia','ancona','salerno','bari','taranto','brindisi','reggio','cosenza'] },
  childhood:true, weight:8, cooldown:8,
  text:'A Lombard war party has slipped past the forts. They are taking stock, and prisoners to hold for ransom.' },
{ id:'late_raid_moorish_riders', pack:'late_life', title:'Riders from the Hills',
  trigger:{ tierMax:2, yearMin:477, yearMax:600, chance:0.12,
    countyIds:['tunis','kairouan','constantine','tripoli'] },
  childhood:true, weight:8, cooldown:8,
  text:'Moorish horsemen ride down from the hills into the farmland. They are after herds and captives, and the nearest soldiers are a long way off.' },
{ id:'late_raid_desert_riders', pack:'late_life', title:'Riders from the Desert',
  trigger:{ tierMax:2, yearMin:451, yearMax:628, chance:0.12,
    countyIds:['edessa','harran','raqqa','manbij','aleppo','hama','homs','damascus','amman','kufa'] },
  childhood:true, weight:8, cooldown:8,
  text:'Raiders on camels come out of the desert at first light. They mean to seize flocks and captives and be gone before the frontier troops stir.' },
{ id:'late_raid_eastern_riders', pack:'late_life', title:'Riders out of the East',
  trigger:{ tierMax:2, yearMin:451, yearMax:630, chance:0.12,
    countyIds:['merv','nishapur','herat'] },
  childhood:true, weight:8, cooldown:8,
  text:'Mounted raiders from the steppe have passed the frontier posts. They sweep up herds and captives before anyone can gather a force.' },

/* ---------- estate tenants under the colonate ----------
   No event here releases the household. Leaving the land stays with the
   colonate release routes. The estate possessor is bound only by the scheduled
   due events, so these name the possessor’s agent in prose. */
{ id:'late_colonate_home_farm', pack:'late_life', systems:['colonate'], tenureAware:true, title:'Days on the Home Farm',
  trigger:{ stationFlags:['isSerf'], minAge:16, chance:0.25 }, weight:8, cooldown:8,
  text:'The {term:bailiff} wants hands on the home farm: ditches to clear, a wall to raise, the press to repair. Your own plot will have to wait.',
  options:[
    { label:'Work the days well.', desc:'It costs your strength, and people see who can be relied on.', effects:{ health:-1, prestige:3 } },
    { label:'Do as little as you can.', desc:'Save your strength, unless the overseer is watching.', chance:0.7,
      success:{ text:'You look busy all day and go home fresh.', effects:{} },
      failure:{ text:'The overseer catches you idle, and says so with a stick in front of everyone.', effects:{ health:-1, prestige:-3 } } },
    { label:'Pay for a hired hand. ({money:3})', require:{ goldMin:3 }, desc:'Coin goes to the estate, and your own plot gets its work.', effects:{ gold:-3 } }
  ]},
{ id:'late_colonate_heavy_measure', pack:'late_life', systems:['colonate'], tenureAware:true, title:'The Heavy Measure',
  trigger:{ stationFlags:['isSerf'], minAge:16, seasonKinds:['autumn'], chance:0.15 }, weight:6, cooldown:12,
  participants:[
    {slot:'witness', source:'local_witness', required:true, createFallback:true, sameHome:true}
  ],
  text:'The {term:bailiff} has brought a new measure for the crop share, and it looks deeper than the old one. {witness} thinks so too, and says it under their breath.',
  options:[
    { label:'Fill it and say nothing. ({money:3})', require:{ goldMin:3 }, desc:'The extra grain is lost, and there is no quarrel.', effects:{ gold:-3 } },
    { label:'Go short at your own table.', desc:'Fill the measure out of the grain you meant to eat.', effects:{ health:-1 } },
    { label:'Ask for the measure to be checked.', desc:'Custom is on your side if the neighbours will speak to it.', chance:0.4,
      success:{ text:'{witness} stands by you, and the old measure comes back out of the store.',
        effects:{ prestige:4, skills:{lea:1}, standingCharacter:{participant:'witness', amt:5} } },
      failure:{ text:'No one else will swear to it. You pay the full measure and a penalty on top.',
        effects:{ gold:-4, prestige:-3, standingCharacter:{participant:'witness', amt:-3} } } }
  ]},
{ id:'late_colonate_tax_gatherer', pack:'late_life', systems:['colonate'], tenureAware:true, title:'The Tax Gatherer',
  trigger:{ stationFlags:['isSerf'], minAge:16, seasonKinds:['winter','mild_winter','cool_season'], chance:0.25 }, weight:8, cooldown:8,
  text:'The public tax is due. A collector goes through the tenants’ houses with his tablets and two armed men, counting heads, beasts and jars.',
  options:[
    { label:'Pay what is written. ({money:3})', require:{ goldMin:3 }, desc:'The line is marked paid, and the men move on.', effects:{ gold:-3, prestige:1 } },
    { label:'Hide the jars.', desc:'He can only count what he finds.', chance:0.6,
      success:{ text:'He counts a poor house and leaves with very little.', effects:{ gold:-1, skills:{int:1} } },
      failure:{ text:'One of the armed men finds the loose earth. The penalty is heavy.', effects:{ gold:-6, prestige:-3 } } },
    { label:'Plead a bad year.', desc:'He may leave the arrears for later, or take goods now.', chance:0.4,
      success:{ text:'He has heard it at every door today, but this time he writes it down and goes.', effects:{} },
      failure:{ text:'He takes a cloak and a cooking pot against the sum, and his men are rough about it.', effects:{ gold:-3, health:-1 } } }
  ]},
{ id:'late_colonate_extra_demand', pack:'late_life', systems:['colonate'], tenureAware:true, title:'More Than the Custom', once:true,
  trigger:{ stationFlags:['isSerf'], minAge:16, goldMin:4, chance:0.035 }, weight:2, cooldown:32,
  text:'The possessor needs money, and the {term:bailiff} has orders to find it. Every household on the estate is told to pay a sum that no one can remember paying before.',
  options:[
    { label:'Pay the whole sum. ({money:10})', require:{ goldMin:10 }, desc:'The household’s reserve goes, and there is no quarrel.', effects:{ gold:-10 } },
    { label:'Offer a season of extra work.', desc:'Pay with your back instead of your purse.', effects:{ health:-2, prestige:-2 } },
    { label:'Take the complaint to a judge.', desc:'The law lets a tenant object to a new burden. Winning is another matter. The petition costs {money:2}.', require:{ goldMin:2 }, chance:0.35,
      success:{ text:'The judge holds the estate to its old terms. The other tenants will not forget who spoke.',
        effects:{ gold:-2, prestige:8, popularOpinion:4, skills:{lea:1} } },
      failure:{ text:'The judge is a friend of the possessor. You pay the petition, the demand and the costs.',
        effects:{ gold:-10, prestige:-5, health:-1 } } }
  ]},
{ id:'late_colonate_runaway', pack:'late_life', systems:['colonate'], tenureAware:true, title:'A Stranger Off Another Estate',
  trigger:{ stationFlags:['isSerf'], minAge:16, chance:0.04 }, weight:5, cooldown:20,
  participants:[
    {slot:'neighbor', source:'local_neighbor', required:true, createFallback:true, sameHome:true}
  ],
  text:'A hungry stranger is at your door after dark, a tenant who has walked off another estate. Those who shelter such people can be made to pay for it, and {neighbor} may have seen them come.',
  options:[
    { label:'Take the stranger in for a while.', desc:'Another pair of hands, if no one talks.', chance:0.55,
      success:{ text:'{neighbor} holds their tongue. The stranger works hard and moves on in better health.',
        effects:{ gold:3, piety:4, standingCharacter:{participant:'neighbor', amt:5} } },
      failure:{ text:'The estate hears of it. The stranger is led away, and you are made to pay for the time they lost.',
        effects:{ gold:-6, prestige:-5 } } },
    { label:'Give bread and send them on.', desc:'A little food, and nothing for anyone to find.', effects:{ gold:-1, piety:3 } },
    { label:'Report them to the {term:bailiff}.', desc:'The estate pays a small reward. The other tenants will not like it.',
      effects:{ gold:3, piety:-3, popularOpinion:-4, standingCharacter:{participant:'neighbor', amt:-8} } }
  ]},
{ id:'late_colonate_empty_holding', pack:'late_life', systems:['colonate'], tenureAware:true, title:'The Cold Hearth',
  trigger:{ stationFlags:['isSerf'], minAge:16, chance:0.06 }, weight:5, cooldown:24,
  text:'A family from the next plot has gone in the night. The estate still expects a share from their field, and the {term:bailiff} is looking along the row for someone to owe it.',
  options:[
    { label:'Take on the empty field.', desc:'Hard work for two plots, with something left over at harvest.', effects:{ health:-2, gold:6, skills:{ste:1} } },
    { label:'Split it among all the neighbours.', desc:'A smaller load, shared fairly.', effects:{ health:-1, popularOpinion:2, prestige:2 } },
    { label:'Refuse any part of it.', desc:'Keep to your own land and let the estate think what it likes.', chance:0.5,
      success:{ text:'The burden lands on another house.', effects:{ popularOpinion:-2 } },
      failure:{ text:'The field is written against your name anyway, with a charge for the trouble.', effects:{ gold:-4, prestige:-3 } } }
  ]},
{ id:'late_colonate_seed_loan', pack:'late_life', systems:['colonate'], tenureAware:true, title:'Seed Before Spring',
  trigger:{ stationFlags:['isSerf'], minAge:16, goldMax:3, seasonKinds:['winter','mild_winter','cool_season','spring'], chance:0.2 }, weight:6, cooldown:12,
  participants:[
    {slot:'neighbor', source:'local_neighbor', required:true, createFallback:true, sameHome:true}
  ],
  text:'The seed grain is nearly eaten and sowing is close. The estate store can lend, on its own terms. {neighbor} has a little put by as well.',
  options:[
    { label:'Borrow from the estate store.', desc:'Plenty of seed, repaid with extra days of work.', effects:{ gold:4, health:-1, prestige:-2 } },
    { label:'Ask {neighbor} for help.', desc:'A smaller loan, if they can spare it.', chance:0.6,
      success:{ text:'{neighbor} measures out what they can. You will owe them a good turn.',
        effects:{ gold:2, standingCharacter:{participant:'neighbor', amt:6} } },
      failure:{ text:'{neighbor} has hungry mouths too, and takes the asking badly.',
        effects:{ standingCharacter:{participant:'neighbor', amt:-5} } } },
    { label:'Sow thin and eat less.', desc:'Owe nothing, and go hungry until harvest.', effects:{ health:-2, prestige:2 } }
  ]}

);

  var added = FBDATA.events.slice(firstEvent);
  function addedEvent(id) {
    return added.filter(function (ev) { return ev.id === id; })[0];
  }
  function copy(value) { return JSON.parse(JSON.stringify(value)); }

  /* Every raid offers the same choices, each with its own effect records. */
  var raidOptions = addedEvent('late_raid_saxon_ships').options;
  added.forEach(function (ev) {
    if (!ev.options) ev.options = copy(raidOptions);
  });

  /* The 711 start sees the same plague years under the later-start pack. */
  var laterPestilence = copy(addedEvent('late_pestilence_arrives'));
  laterPestilence.id = 'later_pestilence_arrives';
  laterPestilence.pack = 'later_life';
  laterPestilence.bookmarkIds = ['711'];
  FBDATA.events.push(laterPestilence);
}());
