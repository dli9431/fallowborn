'use strict';

const { startParityGame, startPreparedParityGame } = require('./parity');
const { useReviewStartRules } = require('./released-starts');

// Historical review journeys choose their title contract explicitly. Keep the
// standard parity helper and the universal navigation fixture unchanged.
async function startHistoricalGame(page, testInfo, journey) {
  // These historical review journeys may use a candidate start on a public date.
  await useReviewStartRules(page);
  // Historical reviews expose hidden dates by default; callers can retain the
  // ordinary visibility gate explicitly. Parity journeys keep their defaults.
  journey = Object.assign({ unhide:true }, journey);
  // A caller that already booted and prepared its own title (for example after an
  // ordinary Mods reload) sets prepared to reuse it instead of booting again.
  return journey.prepared ? startPreparedParityGame(page, journey)
    : startParityGame(page, testInfo, journey);
}

module.exports = { startHistoricalGame };
