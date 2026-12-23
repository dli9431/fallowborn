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
   relative chance of each weather kind; a zone without it has no weather.
   snowShare (optional) lists, in the same order, the share of rain days,
   0 to 1, that bring snow instead; a zone without it has no snow. */
FBDATA.climateZones = {
  northern_temperate:{ name:'Northern temperate',
    seasons:['spring', 'summer', 'autumn', 'winter'],
    snowShare:[0.15, 0, 0.1, 0.6],
    weather:[
      { drought:5, fair:55, wet:30, storms:5, hard_frost:5 },
      { drought:10, fair:60, wet:20, storms:10 },
      { drought:5, fair:45, wet:35, storms:15 },
      { fair:45, wet:20, storms:15, hard_frost:20 }
    ] },
  mediterranean:{ name:'Mediterranean',
    seasons:['spring', 'dry_summer', 'autumn', 'mild_winter'],
    snowShare:[0.05, 0, 0, 0.15],
    weather:[
      { drought:10, fair:65, wet:20, storms:5 },
      { drought:25, fair:70, storms:5 },
      { drought:5, fair:55, wet:30, storms:10 },
      { fair:50, wet:35, storms:10, hard_frost:5 }
    ] },
  arid:{ name:'Arid',
    seasons:['spring', 'hot_dry', 'autumn', 'cool_season'],
    snowShare:[0, 0, 0, 0.05],
    weather:[
      { drought:25, fair:65, wet:10 },
      { drought:35, fair:60, storms:5 },
      { drought:20, fair:70, wet:10 },
      { drought:10, fair:65, wet:20, hard_frost:5 }
    ] },
  continental:{ name:'Continental',
    seasons:['spring', 'summer', 'autumn', 'winter'],
    snowShare:[0.25, 0, 0.2, 0.85],
    weather:[
      { drought:5, fair:50, wet:30, storms:5, hard_frost:10 },
      { drought:15, fair:60, wet:15, storms:10 },
      { drought:5, fair:50, wet:30, storms:10, hard_frost:5 },
      { fair:40, wet:10, storms:10, hard_frost:40 }
    ] },
  steppe:{ name:'Steppe',
    seasons:['spring', 'summer', 'autumn', 'winter'],
    snowShare:[0.25, 0, 0.25, 0.9],
    weather:[
      { drought:15, fair:55, wet:20, storms:5, hard_frost:5 },
      { drought:30, fair:55, wet:5, storms:10 },
      { drought:15, fair:60, wet:15, storms:5, hard_frost:5 },
      { fair:40, storms:15, hard_frost:45 }
    ] },
  southern_temperate:{ name:'Southern temperate',
    seasons:['autumn', 'winter', 'spring', 'summer'],
    snowShare:[0.1, 0.6, 0.15, 0],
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
     terrain's march days into the county and its daily supply use. Here they
     hold all season, on top of those of the kind of day. No shipped weather
     kind sets marchMult and only drought sets drainMult; the days carry the
     rest.
   - battleFactors maps a unit class id or a unit role (data/units.js) to a
     multiplier above 0, at most 4, of that class's battle quality there,
     on top of balance.terrainBattleFactors; a class's own id wins over
     its role. No shipped weather kind sets it; the days carry it.
   - harvestMult (above 0, at most 4) multiplies the output of farming
     enterprises in the county (the farmer profession on land terrains).
     A season or the one before with harvestMult below 1 is a bad season:
     only there does a lean harvest market shock take hold, reduced by the
     county's building famine protection.
   - siteCapacity maps water, grazing or launching to a multiplier from 0
     to 4 of the renewing capacity of the county's flow and access site
     resources, fixed for each period by the weather on its first day;
     stores keep their size.
   - seaRisk (0 to 1) lowers the sea resources of the county
     (data/county_resources.js).
   - tint (#rrggbb) is the kind's color in the Weather map view and its key;
     data/map_overlays.js holds the look of the weather overlay.
   - days maps kinds of day (FBDATA.dayWeatherKinds below) to relative
     chances: how often each comes up in a season of this kind, before the
     zone's snowShare turns rain into snow. A kind without days has no
     weather of the day.
   A hard frost carries hardship on its own, so the drainMult of its days
   averages only about 1.15 and the hardship multiplier sits below its value
   before weather. */
FBDATA.weatherKinds = {
  drought:{ name:'Drought', harvestMult:0.75, drainMult:1.1,
    siteCapacity:{ water:0.6, grazing:0.6 }, tint:'#cf8d48',
    days:{ clear:92, rain:6, storm:2 } },
  fair:{ name:'Fair', harvestMult:1.05, tint:'#cdd0a4',
    days:{ clear:74, rain:21, storm:5 } },
  wet:{ name:'Wet', harvestMult:0.85,
    siteCapacity:{ water:1.2 }, tint:'#5d9ab8',
    days:{ clear:20, rain:66, storm:14 } },
  storms:{ name:'Storms', fairWeather:false, seaRisk:0.2, tint:'#605c84',
    days:{ clear:30, rain:28, storm:42 } },
  hard_frost:{ name:'Hard frost', hardship:true, fairWeather:false, harvestMult:0.9,
    siteCapacity:{ water:0.7, grazing:0.5 }, tint:'#e8f1f5',
    days:{ clear:32, rain:22, storm:2, frost:44 } }
};

/* Kinds of day: the weather that changes every few days on top of the
   season's. The kinds stand in the order a front's value picks them, like the
   weather kinds. Fields besides name are optional:
   - asSnow names the kind this one becomes on the share of days the zone's
     snowShare gives.
   - lying makes the kind lie on the ground after it fell, until a thaw. Its
     land and sea are the strength of the wash while it lies. It may hold a
     marchMult, drainMult and battleFactors of its own, which multiply those
     of the day while it lies and another kind of day holds.
   - thaw clears what lies after steps steps in a row of this kind; with
     belowSnowShare only where the zone's snowShare is below that number.
   - wash is the color laid over the map where the kind holds, at the
     strength land over land and sea over the water near it. A kind without a
     wash is calm and gets no sign on the map.
   - icon names the kind's picture.
   - marchMult, drainMult and battleFactors have the meaning and ranges they
     have in a weather kind, for the days the kind holds. The shipped kinds set
     marchMult, frost and snow drainMult, and rain, snow and storm
     battleFactors. Lying snow sets marchMult.
   By the days chances above, the average marchMult of a drought or fair season
   or a hard frost is within 5 percent of 1, of a wet season of 1.35 and of a
   storms season of 1.15 where no snow falls. Falling snow has the value of
   rain; lying snow makes a clear or a frost day slower than an ordinary one
   (0.93 and 0.9 times 1.25) and still better than a day of snowfall. That adds
   about 2 percent at most to an average where the snowShare is 0.25 or less,
   and about 10 percent at most in a snowy winter, so a fair one there comes to
   1.12 to 1.14. The average drainMult of the days of a hard frost is within 5
   percent of 1.15, of the days of any other season of 1. A wet season where
   nearly all rain falls as snow (snowShare 0.9) comes to 1.05, so snow has no
   room for more than 1.08. The average battleFactors are within 5 percent of
   0.9 for cavalry, horse archers and missile troops in a wet season, of 0.85
   for missile troops and 0.9 for horse archers in a storms season, and of 1
   for cavalry there and for all of them in any other season; snow has the
   values of rain here too. */
FBDATA.dayWeatherKinds = {
  clear:{ name:'Clear', icon:'fair', marchMult:0.93, thaw:{ steps:2, belowSnowShare:0.35 } },
  rain:{ name:'Rain', icon:'wet', marchMult:1.41, asSnow:'snow', thaw:{ steps:1 },
    battleFactors:{ cavalry:0.85, horse_archer:0.85, missile:0.9 },
    wash:'#346c8e', land:0.25, sea:0.1 },
  storm:{ name:'Storm', icon:'storms', marchMult:1.2, thaw:{ steps:1 },
    battleFactors:{ horse_archer:0.85, missile:0.7 },
    wash:'#26283e', land:0.36, sea:0.42 },
  snow:{ name:'Snow', icon:'snow', marchMult:1.41, drainMult:1.08, lying:{ land:0.32, sea:0, marchMult:1.25 },
    battleFactors:{ cavalry:0.85, horse_archer:0.85, missile:0.9 },
    wash:'#f2f8fb', land:0.42, sea:0.06 },
  frost:{ name:'Frost', icon:'hard_frost', marchMult:0.9, drainMult:1.3,
    wash:'#dbe9f1', land:0.25, sea:0 }
};

/* Timing of the weather of the day.
   - steps: how many times a season it is worked out (36 is every 2.5 days).
   - frontDegrees: seed-grid degrees between the centres of its fronts.
   - frontSteps: how many steps a front lasts.
   - driftDegrees: how far a front moves east each step.
   - snowLiesSteps: how many steps back a fall of snow is remembered. */
FBDATA.dayWeather = { steps:36, frontDegrees:3, frontSteps:1.5, driftDegrees:1.5, snowLiesSteps:6 };

/* Numbers of the season's weather and its forecast.
   - frontDegrees: seed-grid degrees between the centres of its fronts.
   - frontSeasons: how many seasons a front lasts.
   - driftDegrees: how far a front moves east each season.
   - forecastBase, forecastPerSkill, forecastMax: the forecast is right with
     probability forecastBase + forecastPerSkill * the skill of whoever keeps
     the player's stores, at most forecastMax (each 0 to 1).
   - forecastSkill: the skill that counts for it (dip, mar, ste, int, lea).
   - outlookStepMult: the outlook on the next steps of the weather of the day
     is right as often as the forecast for the nearest step, and this many
     times as often as the step before for each later one (0 to 1). */
FBDATA.weatherRules = { frontDegrees:4, frontSeasons:2, driftDegrees:1.5,
  forecastBase:0.6, forecastPerSkill:0.03, forecastMax:0.95, forecastSkill:'ste',
  outlookStepMult:0.85 };

/* Long climate episodes, keyed by id (dust_veil_cold is the cold after the
   536 eruptions; late_antique_cold is the Late Antique Little Ice Age that
   follows it). An episode changes the weather chances of the zones
   it names in every year from years[0] to years[1] (inclusive) and in no other
   year: its zones map a zone id to four objects, for calendar seasons 0
   (Spring) to 3 (Winter), each adding a number (negative to take away) to the
   zone's relative chance of a weather kind in that season, in the same units
   as the zone's own chances. A chance never falls below 0, a kind the zone
   does not list may be added, and episodes that overlap add together. A zone
   an episode does not name, and a zone without weather, is unchanged. Weather
   stays derived and unsaved: only the share of each kind moves.

   Sources for dust_veil_cold and late_antique_cold, each opened and read:
   - Ulf Buntgen, Vladimir Myglan, Fredrik Charpentier Ljungqvist and others,
     "Cooling and societal change during the Late Antique Little Ice Age from
     536 to around 660 AD", Nature Geoscience 9 (2016), 231-236,
     doi:10.1038/ngeo2652. Tree rings from the European Alps and the Russian
     Altai mark pronounced summer cooling after eruptions in 536, 540 and 547,
     the Late Antique Little Ice Age, 536 to about 660; the 540s are the
     coldest decade of the Central Asian record and the second coldest of the
     European one. Read in the paper's abstract and the University of
     Cambridge ("Silent witnesses") and Harvard Gazette reports of it.
   - Michael Sigl and others, "Timing and climate forcing of volcanic eruptions
     for the past 2,500 years", Nature 523 (2015), 543-549,
     doi:10.1038/nature14565: ice cores date a high-latitude Northern
     Hemisphere eruption to 536 and a tropical one to about 540. Francis
     Ludlow, in the Yale news release of 8 July 2015, ties them to unusually
     cold summers in the Northern Hemisphere from 536 to 550.
   - Cassiodorus, Variae XII.25 (to Ambrosius, dated to the early autumn of
     538 by its translator), in Thomas Hodgkin's The Letters of Cassiodorus
     (Project Gutenberg 18590): "a winter without storms, a spring without mildness, and a summer
     without heat", the sun bluish and shadowless, "prolonged frost and
     unseasonable drought" ruining the corn. This is the Italian
     (Mediterranean zone) evidence for dust_veil_cold.
   The numbers are game scale: a few points of a zone's usual hundred, more in
   the cold northern and steppe zones than around the Mediterranean. The
   Buntgen reconstruction covers the Alps and the Altai, so the temperate,
   continental and steppe zones carry the cold; no source read here covers the
   arid or southern zones, so they are left out. */
FBDATA.climateEpisodes = {
  dust_veil_cold:{ years:[536, 550],
    zones:{
      northern_temperate:[
        { fair:-10, hard_frost:8 },
        { fair:-15, hard_frost:10 },
        { fair:-10, hard_frost:6 },
        { fair:-10, hard_frost:10 } ],
      continental:[
        { fair:-10, hard_frost:8 },
        { fair:-15, hard_frost:10 },
        { fair:-10, hard_frost:6 },
        { fair:-10, hard_frost:10 } ],
      steppe:[
        { fair:-10, hard_frost:10 },
        { fair:-15, hard_frost:10 },
        { fair:-10, hard_frost:8 },
        { fair:-10, hard_frost:10 } ],
      mediterranean:[
        { fair:-10, drought:6, hard_frost:4 },
        { fair:-10, drought:6, hard_frost:4 },
        { fair:-10, drought:6, hard_frost:4 },
        { fair:-5, hard_frost:5 } ] } },
  late_antique_cold:{ years:[551, 660],
    zones:{
      northern_temperate:[
        { fair:-3, hard_frost:3 }, { fair:-3, hard_frost:3 }, { fair:-3, hard_frost:3 }, { fair:-3, hard_frost:3 } ],
      continental:[
        { fair:-3, hard_frost:3 }, { fair:-3, hard_frost:3 }, { fair:-3, hard_frost:3 }, { fair:-3, hard_frost:3 } ],
      steppe:[
        { fair:-3, hard_frost:3 }, { fair:-3, hard_frost:3 }, { fair:-3, hard_frost:3 }, { fair:-3, hard_frost:3 } ] } }
};

/* The zone of a county whose geography base assigns none. */
FBDATA.defaultClimateZone = 'northern_temperate';
