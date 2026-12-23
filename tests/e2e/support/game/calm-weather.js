'use strict';

/* Weather scales renewing site capacity and may close a season to outdoor
   games (js/weather.js). A case that pins the declared capacities or needs a
   fair date gives every climate zone fair weather after its start begins;
   fair weather leaves both as declared. The long episodes go too, since
   they add their own kinds to a zone in their years. The weather specs cover
   the rest.
   Callers register data/climate.js, js/climate.js and js/weather.js. */
async function calmWeather(page) {
  await page.evaluate(function () {
    FBDATA.climateEpisodes = {};
    Object.keys(FBDATA.climateZones).forEach(function (id) {
      FBDATA.climateZones[id].weather = [0, 1, 2, 3].map(function () { return { fair:1 }; });
    });
    FB.weatherReset();
  });
}

module.exports = { calmWeather:calmWeather };
