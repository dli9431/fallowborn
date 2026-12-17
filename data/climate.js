/* =========================================================================
   Fallowborn - CLIMATE ZONES AND SEASON KINDS
   =========================================================================
   The calendar is global: state.date.season counts 0 to 3 for every county
   and the top bar names it. What a season means on the ground is local. A
   climate zone maps the four calendar seasons to season kinds, and a
   geography base assigns a zone to each county (data/geographies.js).

   Engine rules ask for a county's local season kind and read the kind's
   properties instead of the calendar index:
   - hardship: armies in the field draw extra supply
     (balance.supplyWinterDrainMult).
   - fairWeather: outdoor games may open (scheduled tournaments).
   Event triggers name kinds with seasonKinds, evaluated at the player's
   county. The legacy index trigger seasons:[0..3] still reads the calendar.

   Bookmarks may override their base's assignments without changing other
   campaigns. Mediterranean winters are mild and arid summers are hot and dry.
   The continental plateau keeps cold winters. southern_temperate turns the
   calendar half a year around. Season kinds and zones are derived, never
   saved. See docs/MODDING.md (Climate zones).

   Weather varies the season from year to year. Each zone may list, for
   calendar seasons 0 (Spring) to 3 (Winter), the relative chance of each
   weather kind; js/weather.js derives every county's weather from the
   campaign's world seed, the season and the county's seed point, so
   neighbouring counties share it and fronts drift east. A weather kind may
   set or clear its season's hardship and fairWeather, and its marchMult,
   drainMult and battleFactors multiply the terrain factors of march days,
   daily supply use and battle quality. Weather is derived, never saved.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

FBDATA.seasonKinds = {
  spring:{ name:'Spring', fairWeather:true },
  summer:{ name:'Summer', fairWeather:true },
  autumn:{ name:'Autumn' },
  winter:{ name:'Winter', hardship:true },
  mild_winter:{ name:'Mild winter' },
  dry_summer:{ name:'Dry summer', fairWeather:true },
  hot_dry:{ name:'Hot dry season', hardship:true },
  cool_season:{ name:'Cool season' }
};

/* seasons lists the season kind of calendar seasons 0 (Spring) to 3
   (Winter) in order. weather (optional) lists, in the same order, the
   relative chance of each weather kind; a zone without it has no weather. */
FBDATA.climateZones = {
  northern_temperate:{ name:'Northern temperate',
    seasons:['spring', 'summer', 'autumn', 'winter'],
    weather:[
      { drought:5, fair:55, wet:30, storms:5, hard_frost:5 },
      { drought:10, fair:60, wet:20, storms:10 },
      { drought:5, fair:45, wet:35, storms:15 },
      { fair:45, wet:20, storms:15, hard_frost:20 }
    ] },
  mediterranean:{ name:'Mediterranean',
    seasons:['spring', 'dry_summer', 'autumn', 'mild_winter'],
    weather:[
      { drought:10, fair:65, wet:20, storms:5 },
      { drought:25, fair:70, storms:5 },
      { drought:5, fair:55, wet:30, storms:10 },
      { fair:50, wet:35, storms:10, hard_frost:5 }
    ] },
  arid:{ name:'Arid',
    seasons:['spring', 'hot_dry', 'autumn', 'cool_season'],
    weather:[
      { drought:25, fair:65, wet:10 },
      { drought:35, fair:60, storms:5 },
      { drought:20, fair:70, wet:10 },
      { drought:10, fair:65, wet:20, hard_frost:5 }
    ] },
  continental:{ name:'Continental',
    seasons:['spring', 'summer', 'autumn', 'winter'],
    weather:[
      { drought:5, fair:50, wet:30, storms:5, hard_frost:10 },
      { drought:15, fair:60, wet:15, storms:10 },
      { drought:5, fair:50, wet:30, storms:10, hard_frost:5 },
      { fair:40, wet:10, storms:10, hard_frost:40 }
    ] },
  steppe:{ name:'Steppe',
    seasons:['spring', 'summer', 'autumn', 'winter'],
    weather:[
      { drought:15, fair:55, wet:20, storms:5, hard_frost:5 },
      { drought:30, fair:55, wet:5, storms:10 },
      { drought:15, fair:60, wet:15, storms:5, hard_frost:5 },
      { fair:40, storms:15, hard_frost:45 }
    ] },
  southern_temperate:{ name:'Southern temperate',
    seasons:['autumn', 'winter', 'spring', 'summer'],
    weather:[
      { drought:5, fair:45, wet:35, storms:15 },
      { fair:45, wet:20, storms:15, hard_frost:20 },
      { drought:5, fair:55, wet:30, storms:5, hard_frost:5 },
      { drought:10, fair:60, wet:20, storms:10 }
    ] }
};

/* Weather kinds, in the order a weather front runs from dry to cold: a
   county's front value picks the kind whose share of the zone's chances
   covers it, so neighbouring zones with different tables still lean the
   same way. Effect fields, all optional:
   - hardship and fairWeather (true or false) set or clear the season
     kind's flag for that county and season (FB.seasonHasOn): hardship
     raises supply use by balance.supplyWinterDrainMult, and scheduled
     games need fairWeather on their start date.
   - marchMult, drainMult (multipliers above 0, at most 4) multiply the
     terrain's march days into the county and its daily supply use.
   - battleFactors maps a unit class id or a unit role (data/units.js) to a
     multiplier above 0, at most 4, of that class's battle quality there,
     on top of balance.terrainBattleFactors; a class's own id wins over
     its role.
   - harvestMult (above 0, at most 4) multiplies the output of farming
     enterprises in the county (the farmer profession on land terrains).
     A season or the one before with harvestMult below 1 is a bad season:
     only there does a lean harvest market shock take hold, reduced by the
     county's building famine protection.
   - siteCapacity maps water, grazing or launching to a multiplier from 0
     to 4 of the renewing capacity of the county's flow and access site
     resources, fixed for each period by the weather on its first day;
     stores keep their size.
   - seaRisk (0 to 1) and tint (#rrggbb) are declared for later rules and
     map layers and read by no rule yet.
   A hard frost carries hardship on its own, so its drainMult stays small
   and the hardship multiplier sits below its value before weather. */
FBDATA.weatherKinds = {
  drought:{ name:'Drought', harvestMult:0.75, drainMult:1.1,
    siteCapacity:{ water:0.6, grazing:0.6 }, tint:'#c89a4a' },
  fair:{ name:'Fair', harvestMult:1.05, tint:'#9fbf6a' },
  wet:{ name:'Wet', harvestMult:0.85, marchMult:1.35,
    battleFactors:{ cavalry:0.9, horse_archer:0.9, missile:0.9 },
    siteCapacity:{ water:1.2 }, tint:'#5f86a8' },
  storms:{ name:'Storms', fairWeather:false, marchMult:1.15, seaRisk:0.2,
    battleFactors:{ missile:0.85, horse_archer:0.9 }, tint:'#56607a' },
  hard_frost:{ name:'Hard frost', hardship:true, fairWeather:false, harvestMult:0.9,
    drainMult:1.15, siteCapacity:{ water:0.7, grazing:0.5 }, tint:'#b8d0e0' }
};

/* The zone of a county whose geography base assigns none. */
FBDATA.defaultClimateZone = 'northern_temperate';
