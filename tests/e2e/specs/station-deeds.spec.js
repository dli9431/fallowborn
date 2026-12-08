'use strict';
const { test, expect } = require('../support/fixture');
const { startParityGame } = require('../support/game/parity');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, ['index.html', 'data/actions.js', 'data/eras.js', 'data/government_ladders.js',
  'data/starts.js', 'data/starts_451.js', 'data/starts_alexander_1241.js',
  'js/actions.js', 'js/economy.js', 'js/mobile_confederations.js', 'js/starts.js', 'js/station.js']);

/* Rulers and known people of a court are not offered a commoner's work. Each
   row lists Better the household, Work, training & enterprises and Offer
   household service. */
[
  { bookmark:'476', scenario:'nepos_476', who:'Nepos', shown:[true, false, false], courtFigure:false },
  { bookmark:'476', scenario:'odoacer_476', who:'Odoacer', shown:[true, false, false], courtFigure:false },
  { bookmark:'451', scenario:'aetius_451', who:'Aetius', shown:[true, false, false], courtFigure:true },
  { bookmark:'1241', scenario:'alexander_1241', who:'Alexander', shown:[true, false, false], courtFigure:true },
  { bookmark:'476', scenario:'farmer_476', who:'an ordinary farmer', shown:[true, true, true], courtFigure:false }
].forEach(function (row) {
  test('the household deeds offered to ' + row.who + ' suit their position', async function ({ page }, info) {
    await startParityGame(page, info, { bookmark:row.bookmark, scenario:row.scenario, declaredOpening:true });
    const result = await page.evaluate(function () {
      const s = FB.state, before = JSON.stringify(s), rng = FB.getRngState();
      const out = { shown:['better_household', 'livelihoods', 'household_service'].map(function (id) {
        return FB.instantStatus(s, id).shown;
      }), offered:FB.enterprisesOffered(s), courtFigure:FB.startingCourtFigure(s) };
      out.pure = before === JSON.stringify(s) && rng === FB.getRngState();
      return out;
    });
    expect(result).toEqual({ shown:row.shown, offered:row.shown[1], courtFigure:row.courtFigure, pure:true });
  });
});
