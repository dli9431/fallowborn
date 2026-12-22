/* =========================================================================
   Fallowborn — WEATHER EVENTS
   =========================================================================
   Floods, frozen rivers, murrain, drought, storms, good years and snow. Most
   events name the weather kinds they need with the weatherKinds trigger
   (data/climate.js, js/weather.js): the weather of the event's county in the
   current season, so they fire only under their weather. The flood, the frozen
   river and the coastal storm also need a kind of day today (dayWeather): rain
   or storm, frost or snow, storm. A random event is drawn on one or two days a season and has its
   chance on that day alone, so the chance of these three is their chance for
   the whole season (0.35, 0.35 and 0.4) divided by the share of the season's
   days that qualify, taken from the days of the weather kind and the snowShare
   of northern_temperate: 0.72, 0.57 and 0.42. Change them together with those
   tables to keep the events as frequent as they are. The first deep snow, the
   snowed road and the storm over a camp name only a kind of day, so they come
   in any season's weather that brings it, and the first two never where no
   snow falls. Their chances are not fitted to a share of days. The camp is one
   near the player's home, because a trigger reads the weather there and not
   where a host stands. A long climate episode
   that changes a zone's chances (FBDATA.climateEpisodes) makes these happen
   more or less often in its years without any rule of its own. Their wording
   does not name a culture or an era, so every start can use them.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.weather = { eras:['late_antique','early_medieval','high_medieval'] };

FBDATA.events.push(
{ id:'weather_river_flood', title:'The River Over Its Banks',
  trigger:{ tierMax:2, weatherKinds:['wet'], dayWeather:['rain','storm'], seasonKinds:['spring','autumn'], terrains:['farmland','marsh'], chance:0.49 },
  weight:9, cooldown:4,
  text:'Rain has fallen for days, and the river has climbed its banks. Brown water spreads across the low fields and creeps toward the doorsteps.',
  options:[
    { label:'Raise the bank with your neighbours.', desc:'Hard, cold work through the night, remembered afterwards.',
      effects:{ health:-1, prestige:2, log:'Worked the night through to raise the flooded bank.' } },
    { label:'Carry the stores to high ground.', require:{ goldMin:2 }, desc:'Hire carts and hands to save the grain and tools. It costs {money:2}.',
      effects:{ gold:-2, log:'Moved the stores above the flood.' } },
    { label:'Trust the old bank to hold.', desc:'It held in your father’s time. It may hold again.', chance:0.5,
      success:{ text:'The water rises to the bank and stops there. By morning it is falling.', effects:{ prestige:1 } },
      failure:{ text:'The bank gives way before dawn, and the flood takes seed, tools and a season’s hope.', effects:{ gold:-3, health:-1 } } }
  ]},
{ id:'weather_frozen_river', title:'The River Frozen Hard',
  trigger:{ tierMax:2, weatherKinds:['hard_frost'], dayWeather:['frost','snow'], seasonKinds:['winter','mild_winter','cool_season'], chance:0.61 },
  weight:9, cooldown:4,
  text:'The hard frost has locked the river. Where boats ply in other seasons, the ice now bears a loaded sledge, and every road across it is shorter than the long way round.',
  options:[
    { label:'Cross the ice with goods for market.', desc:'A quick trade over the shortest road, if the ice holds.', chance:0.65,
      success:{ text:'The ice rings but holds, and the goods reach the far bank in half the usual time.', effects:{ gold:3 } },
      failure:{ text:'The ice cracks under the sledge. You are pulled out half frozen and the load is lost.', effects:{ health:-2, gold:-1 } } },
    { label:'Cut ice and fish through the holes.', desc:'Slow, cold work that fills the pot.', effects:{ health:-1, gold:1, log:'Fished through the ice.' } },
    { label:'Stay by the fire until the thaw.', desc:'The river will open in its own time.', effects:{ log:'Waited out the frozen river.' } }
  ]},
{ id:'weather_murrain', title:'Sickness Among the Beasts',
  trigger:{ tierMax:2, weatherKinds:['wet'], seasonKinds:['summer','autumn','dry_summer','hot_dry'], terrains:['farmland','hills','steppe'], chance:0.3 },
  weight:8, cooldown:4,
  text:'After the wet weeks, cattle in the district sicken and sink in the pasture. Herdsmen speak of murrain, and nobody agrees on its cause.',
  options:[
    { label:'Burn the carcasses and pen the rest.', require:{ goldMin:2 }, desc:'Costly, but it keeps the sickness from the whole herd. It costs {money:2}.',
      effects:{ gold:-2, prestige:1, log:'Burned the dead beasts and penned the rest.' } },
    { label:'Sell the sick beasts quickly.', desc:'A little silver now, and a name for sharp dealing.', effects:{ gold:2, prestige:-2 } },
    { label:'Ask {god} to spare the herd.', desc:'Prayer costs nothing, and cannot be relied on.', chance:0.5,
      success:{ text:'The sickness passes your pens by. Neighbours speak of it for weeks.', effects:{ piety:2, prestige:1 } },
      failure:{ text:'The murrain takes half your herd before it burns itself out.', effects:{ gold:-3, piety:1 } } }
  ]},
{ id:'weather_drought_wells', title:'The Wells Run Low',
  trigger:{ tierMax:2, weatherKinds:['drought'], seasonKinds:['summer','dry_summer','hot_dry'], chance:0.4 },
  weight:9, cooldown:4,
  text:'No rain has fallen for weeks. The stream is a string of pools, the well draws mud, and the crops lean on the dry ground.',
  options:[
    { label:'Dig the well deeper.', require:{ goldMin:2 }, desc:'Pay for labour and timber to reach the lower water. It costs {money:2}.',
      effects:{ gold:-2, prestige:1, log:'Dug the well deeper in the drought.' } },
    { label:'Carry water from the far spring.', desc:'A long walk each day with a yoke and pails.', effects:{ health:-1, log:'Carried water from the far spring.' } },
    { label:'Pray to {god} for rain.', desc:'The whole district may join you.', chance:0.4,
      success:{ text:'Clouds gather on the third evening, and the rain that follows is soft and long.', effects:{ piety:2, prestige:1 } },
      failure:{ text:'The sky stays clear and hard. People go home thirsty and quiet.', effects:{ health:-1 } } }
  ]},
{ id:'weather_storm_coast', title:'A Storm on the Coast',
  trigger:{ tierMax:2, weatherKinds:['storms'], dayWeather:['storm'], coastal:true, chance:0.95 },
  weight:9, cooldown:4,
  text:'A gale drives surf over the shingle. Boats strain at their moorings, and a vessel is in trouble off the point.',
  options:[
    { label:'Haul the boats above the tide line.', desc:'Heavy work, but the boats survive.', effects:{ health:-1, prestige:1, log:'Hauled the boats clear of the storm.' } },
    { label:'Row out to the stranded crew.', desc:'A dangerous pull through the breakers.', chance:0.5,
      success:{ text:'You bring the crew ashore alive. Their master pays you for it and the village praises you.', effects:{ gold:3, prestige:3 } },
      failure:{ text:'A wave swamps the boat. You come ashore bruised, and the crew is not saved.', effects:{ health:-3 } } },
    { label:'Watch from the shore.', desc:'There is nothing to be done tonight.', effects:{ log:'Watched the storm from the shore.' } }
  ]},
{ id:'weather_good_year', title:'A Good Year',
  trigger:{ tierMax:2, weatherKinds:['fair'], seasonKinds:['autumn'], terrains:['farmland'], chance:0.25 },
  weight:7, cooldown:4,
  text:'Mild, dry weeks have ripened the grain and kept the rot from the sheaves. The barns are filling, and people say it is the best year in memory.',
  options:[
    { label:'Store the surplus for a thin year.', desc:'Grain keeps, and so does a careful name.', effects:{ gold:2, log:'Stored the surplus of a good year.' } },
    { label:'Hold a harvest feast.', require:{ goldMin:1 }, desc:'Share the plenty with the whole district. It costs {money:1}.', effects:{ gold:-1, prestige:3 } },
    { label:'Give a tenth to the poor of the parish.', desc:'Thank the giver of the harvest by feeding the hungry.', effects:{ piety:2, prestige:1 } }
  ]},
{ id:'weather_first_snow', title:'The First Deep Snow',
  trigger:{ tierMax:2, dayWeather:['snow'], seasonKinds:['autumn','winter','mild_winter','cool_season'], chance:0.4 },
  weight:8, cooldown:4,
  text:'Snow has fallen thickly since last night, the first deep snow of the year. The paths are gone, the animals press together for warmth, and hare tracks cross the white ground.',
  options:[
    { label:'Bring the animals under cover.', desc:'Cold work until dark, but none of them are lost.',
      effects:{ health:-1, gold:1, log:'Brought the animals in through the first deep snow.' } },
    { label:'Carry food and fuel to the old people nearby.', require:{ goldMin:1 }, desc:'They cannot dig themselves out. It costs {money:1}.',
      effects:{ gold:-1, piety:2, prestige:1, log:'Carried food and fuel to the old people through the snow.' } },
    { label:'Follow the hare tracks.', desc:'Fresh snow shows where they went. It also hides the ditches.', chance:0.6,
      success:{ text:'The tracks lead you to three hares, and their skins sell well.', effects:{ gold:2 } },
      failure:{ text:'You step into a ditch hidden by the snow and limp home wet to the waist.', effects:{ health:-1 } } }
  ]},
{ id:'weather_snowed_road', title:'The Road Under Snow',
  trigger:{ tierMax:2, dayWeather:['lying:snow'], seasonKinds:['winter','mild_winter','cool_season'], chance:0.25 },
  weight:8, cooldown:4,
  text:'Snow lies deep on the road, and no cart can get through. A carter is stuck near your home with his goods, his oxen and an empty food bag.',
  options:[
    { label:'Dig the road open with your neighbours.', desc:'Two days with shovels, for everyone who needs the road.',
      effects:{ health:-1, prestige:2, log:'Helped dig the road out of the snow.' } },
    { label:'Take the carter in until the road opens.', require:{ goldMin:1 }, desc:'Food and a bed for him, and hay for the oxen. It costs {money:1}.',
      effects:{ gold:-1, piety:1, prestige:1, log:'Took in a carter stranded by the snow.' } },
    { label:'Show him a way around for pay.', desc:'You know the ground, but not what the snow covers.', chance:0.6,
      success:{ text:'You test each step with a pole, and by evening the cart stands on clear road. He pays you well.', effects:{ gold:3 } },
      failure:{ text:'The cart breaks through the snow into a stream. You help pull the oxen out and come home half frozen, without pay.', effects:{ health:-2 } } }
  ]},
{ id:'weather_storm_camp', title:'A Storm Over the Camp',
  trigger:{ tierMax:2, dayWeather:['storm'], chance:0.25 },
  weight:7, cooldown:4,
  text:'Drovers on the way to market have made camp near your home. Tonight a storm has torn down their tents, and their animals are breaking loose in the rain.',
  options:[
    { label:'Bring the drovers in out of the storm.', require:{ goldMin:1 }, desc:'A dry floor and hot food for strangers. It costs {money:1}.',
      effects:{ gold:-1, piety:1, prestige:2, log:'Sheltered a camp of drovers from a storm.' } },
    { label:'Help them catch the animals.', desc:'It is dark, and a frightened ox can crush you.', chance:0.55,
      success:{ text:'By morning every animal is tied up again. The drovers pay you for the night’s work.', effects:{ gold:3, prestige:1 } },
      failure:{ text:'A frightened ox throws you against a cart, and by morning half the herd is gone.', effects:{ health:-2 } } },
    { label:'Bar the door and stay inside.', desc:'They are strangers, and people will hear that you left them outside.',
      effects:{ prestige:-1, log:'Left a camp of drovers out in the storm.' } }
  ]}
);

  /* Pack membership is metadata, never a display-field rewrite. */
  for (var i = firstEvent; i < FBDATA.events.length; i++) {
    FBDATA.events[i].pack = 'weather';
  }
})();
