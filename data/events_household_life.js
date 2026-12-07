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
  text:'Mounted raiders from the steppe have passed the frontier posts. They sweep up herds and captives before anyone can gather a force.' }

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
