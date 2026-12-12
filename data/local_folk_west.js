/* Local folk, West: profiles and venues of the West cultures by era, in the
   record shapes of data/local_folk.js. They join FBDATA.localFolkProfiles
   and FBDATA.localFolkVenues at load; an id that already exists is an
   error, never a replacement. Keep each definition a literal object so the
   translation extractor can read it.

   Only the late antique rows change who is born into a household. The later
   eras hold both the released 867 and 1066 worlds, so their rows add only
   what residents ask for and leave livelihoods, stations and household
   shapes at the FBDATA.balance defaults. */
window.FBDATA = window.FBDATA || {};

FBDATA.localFolkProfiles_west = {
  /* ----- West profiles ----- */
  /* Late Roman countryside: tenants bound to great estates. */
  west_roman_country:{
    match:{ eras:['late_antique'], cultures:['roman', 'iberian', 'basque'] },
    professions:['labor', 'labor', 'labor', 'craft'],
    unfreeLabourChance:0.75,
    sizes:{ children:[1, 3], siblings:[1, 2] },
    requests:{ labor:{ event:'local_folk_west_rent_day', chance:0.4 } }
  },
  /* Late Roman towns: the curiales answer for the town's dues. */
  west_roman_towns:{
    match:{ kinds:['town', 'city'], eras:['late_antique'],
      cultures:['roman', 'iberian', 'basque'] },
    professions:{ labor:4, craft:3, trading:2, civic:1 },
    unfreeLabourChance:0.45,
    traderStationChance:0.4,
    requests:{
      civic:{ event:'local_folk_west_curial_burden', chance:0.4 },
      craft:{ event:'local_folk_west_collegium', chance:0.4 }
    }
  },
  /* Frankish, Gothic and Lombard households: more free smallholders, who
     keep their own arms. */
  west_gothic_frankish:{
    match:{ eras:['late_antique'], cultures:['frankish', 'gothic', 'lombard'] },
    professions:{ labor:5, craft:2, arms:1 },
    unfreeLabourChance:0.4,
    sizes:{ children:[1, 3], siblings:[1, 3] },
    requests:{
      labor:{ event:'local_folk_west_field_bounds', chance:0.4 },
      arms:{ event:'local_folk_west_muster_gear', chance:0.4 }
    }
  },
  west_norse_farmsteads:{
    match:{ kinds:['village'],
      eras:['late_antique', 'early_medieval', 'high_medieval'],
      cultures:['norse'] },
    requests:{
      labor:{ event:'local_folk_west_haymaking', chance:0.4 },
      craft:{ event:'local_folk_west_iron', chance:0.4 }
    }
  },
  west_norse_towns:{
    match:{ kinds:['town', 'city'],
      eras:['late_antique', 'early_medieval', 'high_medieval'],
      cultures:['norse'] },
    requests:{
      trading:{ event:'local_folk_west_cargo', chance:0.4 },
      craft:{ event:'local_folk_west_iron', chance:0.4 }
    }
  },
  west_english_villages:{
    match:{ kinds:['village', 'town'],
      eras:['late_antique', 'early_medieval', 'high_medieval'],
      cultures:['english'] },
    requests:{ labor:{ event:'local_folk_west_ox_team', chance:0.4 } }
  },
  west_english_ports:{
    match:{ kinds:['city'], eras:['late_antique', 'early_medieval'],
      cultures:['english'] },
    requests:{ trading:{ event:'local_folk_west_cargo', chance:0.4 } }
  },
  /* English cities of the high medieval era. A row that also names a
     settlement kind, such as the village row above, is chosen first. */
  west_english_boroughs:{
    match:{ eras:['high_medieval'], cultures:['english'] },
    requests:{
      craft:{ event:'local_folk_west_apprentice_fee', chance:0.4 },
      trading:{ event:'local_folk_west_surety', chance:0.4 }
    }
  },
  west_countryside:{
    match:{ eras:['early_medieval', 'high_medieval'],
      cultures:['roman', 'frankish', 'gothic', 'german', 'italian',
        'lombard', 'norman', 'occitan', 'iberian', 'basque'] },
    requests:{ labor:{ event:'local_folk_west_mill_toll', chance:0.4 } }
  },
  west_market_towns:{
    match:{ kinds:['town', 'city'], eras:['early_medieval'],
      cultures:['roman', 'frankish', 'gothic', 'german', 'italian',
        'lombard', 'norman', 'occitan', 'iberian', 'basque'] },
    requests:{ trading:{ event:'local_folk_west_stall', chance:0.4 } }
  },
  /* The guild town of the high medieval era. */
  west_guild_towns:{
    match:{ kinds:['town', 'city'], eras:['high_medieval'],
      cultures:['roman', 'frankish', 'gothic', 'german', 'italian',
        'lombard', 'norman', 'occitan', 'iberian', 'basque'] },
    requests:{
      craft:{ event:'local_folk_west_apprentice_fee', chance:0.4 },
      trading:{ event:'local_folk_west_surety', chance:0.4 }
    }
  },
  west_celtic:{
    match:{ eras:['late_antique', 'early_medieval', 'high_medieval'],
      cultures:['gaelic', 'brezhon'] },
    requests:{ labor:{ event:'local_folk_west_cattle', chance:0.4 } }
  },
  west_ashkenazi:{
    match:{ eras:['early_medieval', 'high_medieval'],
      cultures:['ashkenazi'] },
    requests:{ trading:{ event:'local_folk_west_surety', chance:0.4 } }
  }
  /* ----- end West profiles ----- */
};

FBDATA.localFolkVenues_west = {
  /* ----- West venues ----- */
  west_bathhouse:{
    label:'The bathhouse',
    desc:'Sit in the warm rooms and choose whether to linger in talk or pay for oil and an attendant.',
    event:'local_folk_west_baths',
    kinds:['town', 'city'], eras:['late_antique', 'early_medieval'],
    cultures:['roman']
  },
  west_threshing_floor:{
    label:'The threshing floor',
    desc:'Join the households on the beaten floor and choose whether to winnow grain or hear how the harvest went.',
    event:'local_folk_west_threshing',
    kinds:['village'],
    cultures:['roman', 'iberian', 'basque', 'italian', 'lombard', 'occitan']
  },
  west_assembly:{
    label:'The neighbours’ assembly',
    desc:'Attend the free neighbours’ meeting and choose whether to propose a division or listen quietly.',
    event:'local_folk_west_assembly',
    cultures:['frankish', 'gothic', 'lombard', 'german', 'norman',
      'italian', 'occitan', 'iberian', 'basque']
  },
  west_thing_site:{
    label:'The thing site',
    desc:'Gather at the assembly booths and choose whether to stand witness for a claim or trade news.',
    event:'local_folk_west_thing',
    cultures:['norse']
  },
  west_moot:{
    label:'The moot',
    desc:'Attend the open moot and choose whether to swear to their good name or urge both sides to settle.',
    event:'local_folk_west_moot_meeting',
    cultures:['english']
  },
  west_fair_green:{
    label:'The fair green',
    desc:'Walk the crowded fair green and choose whether to hear the songs or wager on the races.',
    event:'local_folk_west_fair',
    cultures:['gaelic', 'brezhon']
  },
  west_guild_hall:{
    label:'The guild hall',
    desc:'Sit as a guest at the guild feast and choose whether to pay a share of the table or talk prices.',
    event:'local_folk_west_guild_feast',
    kinds:['town', 'city'], eras:['high_medieval'],
    cultures:['german', 'italian', 'occitan', 'norman'], faiths:['catholic']
  },
  west_community_house:{
    label:'The community house',
    desc:'Meet among the town’s families and choose whether to trade news or give to the travellers’ collection.',
    event:'local_folk_west_community',
    eras:['early_medieval', 'high_medieval'],
    cultures:['ashkenazi']
  }
  /* ----- end West venues ----- */
};

(function () {
  'use strict';
  function join(target, rows, label) {
    if (!target) return;
    Object.keys(rows).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(target, id))
        throw new Error('Duplicate ' + label + ': ' + id);
      target[id] = rows[id];
    });
  }
  join(FBDATA.localFolkProfiles, FBDATA.localFolkProfiles_west, 'West local folk profile');
  join(FBDATA.localFolkVenues, FBDATA.localFolkVenues_west, 'West local folk venue');
})();
