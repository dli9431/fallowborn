'use strict';

const { startHistoricalGame } = require('./historical-start');

/* Draw the map in Simple detail (the base image), whatever the device's own
   default is. Specs that read the base image, or that turn map tiles on
   themselves and compare, start from it. It turns the tile path off without
   touching the player's setting, and works before or after a world exists. */
async function useSimpleMap(page) {
  await page.evaluate(function () { FB.mapTiles.setEnabled(false); });
}

/* startHistoricalGame, then Simple detail. */
async function startOnSimpleMap(page, testInfo, journey) {
  const started = await startHistoricalGame(page, testInfo, journey);
  await useSimpleMap(page);
  return started;
}

module.exports = { useSimpleMap:useSimpleMap, startOnSimpleMap:startOnSimpleMap };
